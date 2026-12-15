---
id: virtualizacao
titulo: Virtualização
tipo: termo
categoria: servidores
nivel: intermediario
resumo: Rodar várias máquinas virtuais (VMs) num único servidor físico, cada uma com seu sistema, CPU, memória, disco e rede.
sinonimos: [VM, máquina virtual, hypervisor, hipervisor, VMware, ESXi, vCenter, Hyper-V, Proxmox, snapshot, host]
tags: [servidores, datacenter]
relacionados: [vlan, computacao-em-nuvem, rdp, ssh]
---

## O que é?

**Virtualização** é dividir um servidor físico (o **host**) em várias **máquinas virtuais** (os **guests**). Quem faz isso é o **hipervisor**.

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
- **Datastore / storage**: onde ficam os discos das VMs.

## Como funciona?

O hipervisor reparte CPU, memória, disco e rede do host entre as VMs. Cada VM acha que tem hardware próprio.

Na rede, o hipervisor cria um **switch virtual** (vSwitch, bridge `vmbr0` no Proxmox). Cada placa de rede virtual de VM liga nele, e o vSwitch sai para a rede física pelas placas do host.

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

## Problemas comuns

- **Datastore cheio**: snapshots antigos ou disco "thin" crescendo. Monitore espaço livre.
- **VM sem rede**: port group com a VLAN errada, ou a VLAN não está liberada no trunk do switch físico.
- **Lentidão geral**: *overcommit* de memória ou CPU (mais recursos prometidos às VMs do que o host tem).
- **Horário errado nas VMs**: sincronize o host e as VMs com NTP; problema clássico em domínio AD.
