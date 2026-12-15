---
id: cisco-ios
titulo: Cisco IOS
tipo: termo
categoria: equipamentos
nivel: intermediario
resumo: O sistema dos switches e roteadores Cisco. Funciona por modos (usuário, privilegiado, configuração) e a configuração só fica salva depois do write.
sinonimos: [Cisco, IOS, IOS-XE, Catalyst, CLI Cisco, running-config, startup-config]
tags: [cisco, cli, hardware]
relacionados: [switch, roteador, vlan, ssh, snmp]
---

## O que é?

O **IOS** (e o IOS-XE, mais novo) é o sistema dos switches **Catalyst** e roteadores **ISR** da Cisco. A sintaxe virou padrão de mercado: muitos fabricantes (Huawei, Dell, Aruba, Intelbras) usam comandos parecidos.

```anatomia
titulo: O prompt diz em que modo você está
linhas:
  - Usuário: "[host:SW-ANDAR1][u:>]"
  - Privilegiado: "[host:SW-ANDAR1][p:#]"
  - Configuração: "[host:SW-ANDAR1][c:(config)#]"
  - Interface: "[host:SW-ANDAR1][i:(config-if)#]"
grupos:
  host: Nome do equipamento | Definido com `hostname`. Leia **sempre** antes de digitar, para não configurar o switch errado.
  u: Usuário | Só consultas básicas. `enable` sobe para o privilegiado.
  p: Privilegiado | Todos os `show`, `copy` e `reload`. `configure terminal` entra na configuração.
  c: Configuração global | Muda o equipamento todo (hostname, VLANs, rotas). `exit` volta um nível, `end` volta direto ao #.
  i: Interface | Muda só aquela porta (`interface gi1/0/5`). Existem outros submodos, como config-vlan e config-line.
```

> [!ANALOGIA]
> A **running-config** é o documento aberto no Word, com tudo o que você mudou. A **startup-config** é o arquivo salvo no disco. Se a energia acabar antes do Ctrl+S (`copy running-config startup-config`), você perde tudo o que não salvou.

## Como funciona?

O IOS trabalha em **modos**, e o prompt mostra onde você está:

| Prompt | Modo | Como entrar |
|---|---|---|
| `SW1>` | Usuário (só consulta básica) | Ao conectar |
| `SW1#` | Privilegiado (todos os `show`) | `enable` |
| `SW1(config)#` | Configuração global | `configure terminal` |
| `SW1(config-if)#` | Configuração de interface | `interface Gi1/0/5` |

Duas configurações existem ao mesmo tempo:

- **running-config**: a que está valendo agora, na memória
- **startup-config**: a que é carregada ao ligar

Se não salvar com `write memory` (ou `copy running-config startup-config`), **tudo se perde no próximo reboot**.

Atalhos que salvam tempo:

- Comandos aceitam abreviação: `sh ip int br` = `show ip interface brief`
- `?` mostra as opções, `Tab` completa
- `no` desfaz um comando: `no shutdown`
- `do` executa um `show` dentro do modo de configuração: `do show vlan brief`
- Filtros: `show running-config | include hostname`, `| section interface`, `| begin vlan`

```cena
titulo: Running-config x startup-config
equipamentos:
  - id: tec
    tipo: notebook
    nome: Você (SSH)
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: SW-ANDAR1
    linhas: ["running: porta 18 na VLAN 1", "startup: porta 18 na VLAN 1"]
    pos: [1.6, 0]
cabos: [tec - sw]
passos:
  - texto: "O switch guarda duas configurações: a **running-config** (a que está valendo agora, na memória) e a **startup-config** (a salva, que é carregada quando ele liga)."
    destaque: [sw]
  - texto: "Você coloca a porta 18 na VLAN 30. O comando vale **na hora**, mas só na running. A startup continua a antiga."
    envia: tec > sw
    rotulo: vlan 30
    campos:
      Comando: switchport access vlan 30
      Vale agora?: sim
      Está salvo?: não
    atualiza:
      sw: ["running: porta 18 na VLAN 30 ✔", "startup: porta 18 na VLAN 1"]
  - texto: "Dias depois falta energia. O switch religa e carrega a **startup-config**: a mudança **sumiu** e a câmera da porta 18 para de funcionar."
    destaque: [sw]
    atualiza:
      sw: ["running: porta 18 na VLAN 1 ✘", "startup: porta 18 na VLAN 1"]
  - texto: "Do jeito certo: depois de configurar e testar, salve com `copy running-config startup-config` (ou `write memory`). Agora a mudança sobrevive a qualquer reinício."
    envia: tec > sw
    rotulo: copy run start
    tipo: resposta
    campos:
      Comando: copy running-config startup-config
      Está salvo?: sim
    atualiza:
      sw: ["running: porta 18 na VLAN 30 ✔", "startup: porta 18 na VLAN 30 ✔"]
```

## Como age nos equipamentos?

- **Acesso**: cabo console (9600 bauds, 8N1) no primeiro acesso; depois [[ssh]]. Telnet ainda aparece em equipamento antigo, mas é inseguro.
- **[[switch]] Catalyst**: VLANs, portas access/trunk, STP, PoE.
- **[[roteador]] ISR**: interfaces, rotas, NAT, ACLs, VPN.
- **Monitoramento**: [[snmp]] para o [[zabbix]].

## Na prática

Consultas do dia a dia:

```cisco
enable
show version
show running-config
show ip interface brief
show interfaces status
show vlan brief
show ip route
show logging
show mac address-table
```

Configurar uma porta e salvar:

```cisco
configure terminal
 hostname SW-ANDAR1
 interface GigabitEthernet1/0/5
  description PC-Recepcao
  switchport mode access
  switchport access vlan 10
 end
write memory
```

Habilitar acesso [[ssh]]:

```cisco
configure terminal
 ip domain-name empresa.local
 crypto key generate rsa modulus 2048
 ip ssh version 2
 username suporte privilege 15 secret <SENHA_FORTE>
 line vty 0 15
  transport input ssh
  login local
 end
write memory
```

> [!DICA]
> Antes de uma mudança arriscada remota, rode `reload in 10`. Se você perder o acesso, o equipamento reinicia em 10 minutos com a config salva. Se deu tudo certo, cancele com `reload cancel`.

> [!SITUACAO]
> **"Chegou um switch de andar novo. Em qual porta do switch principal ele está ligado?"** Em vez de seguir o cabo pelo forro:
>
> ```cisco
> show cdp neighbors
> ! Device ID   Local Intrf   Holdtme  Capability  Platform  Port ID
> ! SW-ANDAR2   Gig 1/0/48    142      S I         C9200L    Gig 1/0/52
> ```
>
> A linha diz: o vizinho **SW-ANDAR2** está na porta **Gi1/0/48** deste switch, ligado na porta **Gi1/0/52** dele. O CDP só enxerga equipamentos Cisco. Para outros fabricantes, use `show lldp neighbors` (com `lldp run` ativado).

## Problemas comuns

- **`% Invalid input detected`**: comando no modo errado (ex.: `show` dentro do config sem `do`) ou erro de digitação no ponto marcado com `^`.
- **Config perdida após queda de energia**: não foi salva.
- **Porta em `err-disabled`**: ver [[switch]].
- **SSH antigo recusando conexão** de clientes novos: equipamento com algoritmos legados. Veja [[ssh]].
