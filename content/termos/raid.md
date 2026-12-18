---
id: raid
titulo: RAID (discos espelhados e paridade)
tipo: termo
categoria: servidores
nivel: intermediario
resumo: Juntar vários discos para que o servidor continue funcionando quando um deles queima. Protege contra falha de disco, não contra apagar arquivo ou ransomware. RAID não é backup.
sinonimos: [RAID 0, RAID 1, RAID 5, RAID 6, RAID 10, espelhamento, mirror, paridade, striping, disco degradado, degraded, rebuild, reconstrução, hot spare, disco reserva, controladora RAID, PERC, Smart Array, mdadm, Storage Spaces, virtual disk, volume lógico]
tags: [servidores, hardware, discos]
relacionados: [servidor, backup, idrac-ilo, ransomware, virtualizacao, desempenho-de-servidor]
---

## O que é?

**RAID** é juntar vários discos físicos para o sistema enxergar **um disco só** (o *volume* ou *disco virtual*), com uma vantagem: **se um disco queimar, nada para e nada se perde**. Dependendo do tipo, também fica mais rápido.

Disco é a peça que mais quebra num [[servidor]]. Sem RAID, um disco morto é servidor parado e restauração de [[backup]]. Com RAID, é trocar a peça com o servidor ligado.

| Tipo | Como guarda | Discos (mín.) | Espaço útil | Aguenta perder | Bom para |
|---|---|---|---|---|---|
| **RAID 0** | Divide os dados entre os discos | 2 | Soma de todos | **Nenhum** | Nunca em servidor (só velocidade, risco dobrado) |
| **RAID 1** | Espelho: o mesmo dado nos dois | 2 | 1 disco | 1 disco | Disco do sistema operacional |
| **RAID 5** | Divide + 1 disco de **paridade** | 3 | Todos menos 1 | 1 disco | Arquivos, com poucos discos pequenos |
| **RAID 6** | Divide + 2 de paridade | 4 | Todos menos 2 | 2 discos | Muitos discos grandes, backup |
| **RAID 10** | Espelhos, e os espelhos divididos | 4 | Metade | 1 por par | Banco de dados e VMs (o mais rápido e seguro) |

Exemplo com **4 discos de 4 TB**: RAID 5 dá 12 TB, RAID 6 dá 8 TB, RAID 10 dá 8 TB.

> [!ANALOGIA]
> **RAID 1** é ter **duas cópias da mesma chave de casa**, uma em cada bolso: perdeu uma, abre com a outra. **RAID 5** é mais esperto: é como uma conta com "prova real". Se você sabe que A + B + C = 10 e perdeu o B, dá para **recalcular** o B a partir do resto. A paridade é essa prova real. Mas nenhum dos dois ajuda se **você mesmo jogar a chave fora**: o RAID copia na hora tudo que você faz, inclusive apagar um arquivo ou um vírus criptografando tudo. Para isso existe o [[backup]].

```camadas
titulo: O que o sistema enxerga e o que existe de verdade
camadas:
  - nome: O que o Windows ou o Linux vê
    itens: ["Disco C: (240 GB)", "Disco D: (8 TB)"]
    nota: Para o sistema operacional, são discos normais. Ele não sabe quantos discos físicos existem embaixo.
  - nome: Discos virtuais (volumes)
    itens: [RAID 1 com 2 SSDs, RAID 10 com 4 HDs]
    nota: Criados na controladora. É aqui que aparece o estado Online, Degradado ou Reconstruindo.
  - nome: Controladora RAID
    itens: [Dell PERC, HPE Smart Array, ou software (mdadm, Storage Spaces)]
    nota: Faz as contas e grava nos discos. Controladora de hardware tem bateria e memória próprias.
  - nome: Discos físicos
    itens: [2 SSDs, 4 HDs, 1 disco reserva (hot spare)]
    nota: As peças que de fato quebram. Ficam em gavetas na frente do servidor e trocam com ele ligado.
```

## Como funciona?

A controladora grava cada dado de um jeito que permite **reconstruir** qualquer disco que falte. Quando um disco morre, o volume fica **degradado**: continua funcionando, mas **sem proteção** até você trocar o disco e a controladora terminar a **reconstrução** (*rebuild*).

```cena
titulo: Um disco queima num RAID 1
equipamentos:
  - id: srv
    tipo: servidor
    nome: SRV-ARQ01
    linhas: [vê só o disco D:]
    pos: [0, 0.5]
  - id: d1
    tipo: disco
    nome: Disco 0
    linhas: [Online]
    pos: [2, 0]
  - id: d2
    tipo: disco
    nome: Disco 1
    linhas: [Online]
    pos: [2, 1]
  - id: hs
    tipo: disco
    nome: Disco reserva
    linhas: [Hot spare]
    pos: [3, 0.5]
cabos: [srv - d1, srv - d2, srv - hs]
areas:
  - nome: Controladora RAID
    itens: [d1, d2, hs]
    cor: cinza
tabelas:
  - id: vd
    titulo: Estado do volume (na iDRAC)
    colunas: [Volume, Estado]
passos:
  - texto: 'Normal. Cada arquivo salvo no D: é gravado **nos dois discos ao mesmo tempo**.'
    envia: [srv > d1, srv > d2]
    rotulo: Gravar Notas.xlsx
    tabelas:
      vd:
        - [RAID 1 (D:), Online]
  - texto: O Disco 1 queima. O LED da gaveta fica **âmbar** e a controladora tira o disco do volume.
    destaque: [d2]
    atualiza:
      d2: [Falhou]
    tabelas:
      vd:
        - [RAID 1 (D:), Degradado]
  - texto: "Os usuários **não percebem nada**: tudo continua sendo lido e gravado no Disco 0. Mas agora não há mais cópia. Se o Disco 0 também falhar, perde tudo."
    envia: srv > d1
    rotulo: Gravar
    campos:
      Proteção: nenhuma
  - texto: Como havia um **disco reserva**, a controladora começa sozinha a **reconstrução**, copiando tudo do Disco 0 para ele. O servidor fica um pouco mais lento nesse tempo.
    envia: d1 > hs
    rotulo: Rebuild
    atualiza:
      hs: [Reconstruindo 37%]
    tabelas:
      vd:
        - [RAID 1 (D:), Reconstruindo]
  - texto: "Rebuild terminado: volume **Online** de novo. Agora troque o disco queimado (com o servidor ligado, é *hot-swap*), e ele vira o novo reserva."
    destaque: [hs, d1]
    atualiza:
      hs: [Online]
      d2: [Trocar (vira reserva)]
    tabelas:
      vd:
        - [RAID 1 (D:), Online]
```

## Como age nos equipamentos?

- **Na [[idrac-ilo]]**: em **Storage** aparecem os discos físicos e os virtuais com o estado. É lá que chega primeiro o alerta "Virtual disk degraded".
- **No [[zabbix]]**: monitore o RAID por **SNMP** ou **Redfish** da iDRAC/iLO, ou pelo agente com a ferramenta da controladora. RAID degradado sem alerta pode ficar meses assim até o segundo disco morrer.
- **Na frente do servidor**: cada gaveta tem LED. Verde = ok; **âmbar piscando** = falha ou alerta. Antes de puxar uma gaveta, **confirme na iDRAC qual é o disco** (dá para mandar o LED piscar).
- **Em [[virtualizacao]]**: o RAID fica no host. As VMs nem sabem que ele existe.

Veja como um disco com falha aparece na frente do servidor:

```hardware
titulo: 'O alerta diz "disco 2 com falha": qual gaveta puxar?'
vista: frente
falha: [disco-2]
destaque: [discos]
tour: [discos, painel, etiqueta]
notas:
  discos: 'Olhe a gaveta **2**: o LED de baixo está **âmbar piscando** e o de atividade apagou. É esse disco que saiu do RAID. Os outros seguem com o verde fixo e o de atividade piscando.'
  painel: 'O painel também fica âmbar: o servidor está avisando que há algo errado no hardware.'
  etiqueta: 'Para pedir o disco novo na garantia, o fabricante vai pedir este número.'
```

## Na prática

```bash
# RAID por software no Linux (mdadm)
cat /proc/mdstat                 # [UU] = os dois discos ok; [U_] = um faltando (degradado)
sudo mdadm --detail /dev/md0     # estado, discos e progresso do rebuild
```

```powershell
# Windows com Storage Spaces (RAID por software)
Get-VirtualDisk | Select-Object FriendlyName, ResiliencySettingName, HealthStatus, OperationalStatus
Get-PhysicalDisk | Select-Object FriendlyName, MediaType, HealthStatus, OperationalStatus

# Com controladora de hardware, o Windows vê só um disco: o estado real fica na iDRAC/iLO
# ou na ferramenta do fabricante (Dell OpenManage / perccli, HPE ssacli)
```

> [!SITUACAO]
> **"Chegou um alerta: Virtual Disk 1 on RAID Controller is degraded."** Ninguém reclamou, tudo funciona. É urgente mesmo assim.
>
> 1. **Confirme na [[idrac-ilo]]**: Storage → Virtual Disks mostra **Degraded**; Physical Disks mostra qual disco está **Failed** (ex.: "Disk 1 in Bay 1").
> 2. **Confira o backup** de ontem antes de qualquer coisa: se outro disco falhar durante o conserto, é dele que você vai precisar.
> 3. **Abra o chamado de garantia** com o fabricante (número de série/*service tag* na iDRAC) ou providencie um disco **igual ou maior**, do mesmo tipo.
> 4. **Troque com o servidor ligado**, puxando a gaveta certa (mande o LED piscar pela iDRAC para não errar).
> 5. **Acompanhe o rebuild** até o volume voltar a **Online**. Em discos grandes pode levar horas, e o servidor fica mais lento nesse período.
>
> Nunca puxe o disco "bom" de um RAID degradado: é perda total.

## Problemas comuns

- **"Tenho RAID, não preciso de backup"**: errado. Arquivo apagado, corrompido ou criptografado por [[ransomware]] é apagado, corrompido ou criptografado **nos dois discos ao mesmo tempo**.
- **RAID 5 com discos enormes**: o rebuild de um disco de 12 TB leva muitas horas, e nesse tempo um segundo erro derruba tudo. Para discos grandes, prefira RAID 6 ou RAID 10.
- **Degradado há meses**: ninguém monitorava. Coloque o estado do RAID no Zabbix.
- **Disco trocado errado**: puxar a gaveta errada num RAID degradado é perda total. Sempre identifique pelo LED e pelo número da baia.
- **Bateria da controladora fraca**: a controladora desliga o cache de escrita para não perder dado, e o servidor fica muito mais lento. Aparece como aviso na iDRAC.
