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

## Problemas comuns

- **`% Invalid input detected`**: comando no modo errado (ex.: `show` dentro do config sem `do`) ou erro de digitação no ponto marcado com `^`.
- **Config perdida após queda de energia**: não foi salva.
- **Porta em `err-disabled`**: ver [[switch]].
- **SSH antigo recusando conexão** de clientes novos: equipamento com algoritmos legados. Veja [[ssh]].
