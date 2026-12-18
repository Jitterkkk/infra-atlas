---
id: virtualizacao
titulo: Virtualização
tipo: termo
categoria: servidores
nivel: intermediario
resumo: Rodar várias máquinas virtuais (VMs) num único servidor físico, cada uma com seu sistema, CPU, memória, disco e rede.
sinonimos: [VM, máquina virtual, hypervisor, hipervisor, VMware, ESXi, vCenter, Hyper-V, Proxmox, snapshot, host]
tags: [servidores, datacenter]
relacionados: [vlan, computacao-em-nuvem, rdp, ssh, servidor, raid, idrac-ilo, desempenho-de-servidor]
---

## O que é?

**Virtualização** é dividir um [[servidor]] físico (o **host**) em várias **máquinas virtuais** (os **guests**). Quem faz isso é o **hipervisor**.

| Tipo | Como roda | Exemplos |
|---|---|---|
| Tipo 1 (bare metal) | Direto no hardware | VMware ESXi, Microsoft Hyper-V, Proxmox VE, XCP-ng |
| Tipo 2 | Em cima de um sistema operacional | VirtualBox, VMware Workstation |

A [[computacao-em-nuvem]] é, no fundo, virtualização em larga escala que você aluga.

Termos do dia a dia:

- **Snapshot**: "foto" do estado da VM para voltar depois. **Não é backup.**
- **Template**: VM modelo para criar outras rapidamente.
- **Cluster / HA**: vários hosts; se um cai, as VMs sobem em outro.
- **vMotion / migração ao vivo**: mover a VM de host sem desligar.
- **Datastore / storage**: onde ficam os discos das VMs (no host, normalmente em [[raid]]).

```camadas
titulo: O que fica em cima do quê num servidor de virtualização
camadas:
  - nome: Máquinas virtuais
    itens: [VM Windows Server (AD), VM Ubuntu (Zabbix), VM firewall]
    nota: Cada VM acha que tem um computador só para ela.
  - nome: Hardware virtual
    itens: [vCPU, vRAM, disco virtual, placa de rede virtual]
    nota: O que cada VM enxerga. Criado e limitado pelo hypervisor.
  - nome: Hypervisor
    itens: [VMware ESXi, Proxmox, Hyper-V]
    nota: Divide o hardware de verdade entre as VMs e isola uma da outra.
  - nome: Servidor físico (host)
    itens: [CPU, memória RAM, discos, placas de rede]
    nota: O hardware real. Se ele cair, todas as VMs caem juntas (por isso cluster e backup).
```

> [!ANALOGIA]
> Um servidor de virtualização é um **prédio de apartamentos**. O terreno e a estrutura são o servidor físico. A administração do condomínio (o **hypervisor**) divide água, luz e espaço entre os apartamentos. Cada apartamento (a **VM**) tem porta, móveis e moradores próprios, e não entra no vizinho. Se o prédio pegar fogo, todos os apartamentos são afetados.

## Como funciona?

O hipervisor reparte CPU, memória, disco e rede do host entre as VMs. Cada VM acha que tem hardware próprio.

Na rede, o hipervisor cria um **switch virtual** (vSwitch, bridge `vmbr0` no Proxmox). Cada placa de rede virtual de VM liga nele, e o vSwitch sai para a rede física pelas placas do host.

```cena
titulo: A rede dentro do servidor de virtualização
equipamentos:
  - id: vm1
    tipo: vm
    nome: VM do AD
    linhas: [192.168.1.10, "MAC 00:50:56:…"]
    pos: [0, 0]
  - id: vm2
    tipo: vm
    nome: VM do Zabbix
    linhas: [192.168.1.15, "MAC 00:50:56:…"]
    pos: [0, 1]
  - id: vsw
    tipo: switch
    nome: Switch virtual
    pos: [1, 0.5]
  - id: sw
    tipo: switch
    nome: Switch físico
    pos: [2, 0.5]
  - id: rt
    tipo: roteador
    nome: Roteador
    pos: [3, 0.5]
cabos: [vm1 - vsw, vm2 - vsw, vsw - sw (placa física), sw - rt]
areas:
  - nome: Servidor físico (host)
    itens: [vm1, vm2, vsw]
    cor: roxo
passos:
  - texto: Dentro do servidor físico, as VMs se ligam a um **switch virtual** (vSwitch no VMware, bridge no Proxmox, switch virtual no Hyper-V). Ele funciona como um switch de verdade, só que em software.
    destaque: [vsw]
  - texto: O Zabbix consulta o AD. As duas VMs estão no mesmo host, então o tráfego passa só pelo switch virtual e **nem sai do servidor**. Um analisador de tráfego no switch físico não veria essa conversa.
    envia: vm2 > vsw > vm1
    rotulo: Consulta
    campos:
      IP origem: 192.168.1.15
      IP destino: 192.168.1.10
      Passa no cabo?: não
  - texto: Para falar com o resto da rede, o switch virtual usa a **placa de rede física** do servidor (o uplink). Daí para frente, é tráfego normal como o de qualquer máquina.
    envia: vm1 > vsw > sw > rt
    rotulo: Internet
    campos:
      Sai por: placa física do host
  - texto: "Cada VM tem um MAC próprio, normalmente da faixa do fabricante do hypervisor: **00:50:56** (VMware), **00:15:5D** (Hyper-V), **BC:24:11** (Proxmox). Ver esse começo na tabela do switch já diz: isso é uma VM."
    destaque: [vm1, vm2]
```

## Como age nos equipamentos?

- A porta do [[switch]] físico ligada ao host é normalmente **trunk**, e cada VM ou port group recebe a [[vlan]] dela.
- O host tem um IP de gerência (interface web do ESXi, Proxmox na porta 8006, Hyper-V Manager).
- O [[zabbix]] monitora tanto o host (CPU, memória, datastore) quanto as VMs (agent dentro de cada uma).

## Na prática

Proxmox (no shell do host):

```bash
qm list                 # VMs e estado
qm start 101
qm shutdown 101
qm snapshot 101 antes-update
pct list                # containers LXC
```

Hyper-V (PowerShell como admin):

```powershell
Get-VM
Start-VM -Name "SRV-AD01"
Checkpoint-VM -Name "SRV-AD01" -SnapshotName "antes-update"
Get-VMNetworkAdapter -VMName "SRV-AD01" | Select VMName, SwitchName, IPAddresses
```

VMware ESXi (SSH no host):

```bash
vim-cmd vmsvc/getallvms
vim-cmd vmsvc/power.getstate 12
```

> [!ATENCAO]
> Snapshot esquecido cresce sem parar e pode **lotar o datastore**, derrubando todas as VMs daquele storage. Crie, faça a mudança, valide e apague.

> [!SITUACAO]
> **"Clonei uma VM e ela ficou sem rede"** (ou derrubou a rede da original). Os suspeitos:
>
> 1. **Placa virtual no lugar errado**: ligada no port group / bridge / VLAN errada. Confira nas configurações da VM em qual rede a placa está.
> 2. **MAC duplicado**: o clone manteve o mesmo MAC da original. Gere um novo MAC para a placa do clone.
> 3. **IP fixo duplicado**: o clone subiu com o mesmo IP da original. Troque o IP antes de ligar as duas juntas.
> 4. **Windows clonado sem Sysprep**: mesmo SID, problemas para entrar no domínio.

## Problemas comuns

- **Datastore cheio**: snapshots antigos ou disco "thin" crescendo. Monitore espaço livre.
- **VM sem rede**: port group com a VLAN errada, ou a VLAN não está liberada no trunk do switch físico.
- **Lentidão geral** ([[desempenho-de-servidor]]): *overcommit* de memória ou CPU (mais recursos prometidos às VMs do que o host tem).
- **Horário errado nas VMs**: sincronize o host e as VMs com NTP; problema clássico em domínio AD.
