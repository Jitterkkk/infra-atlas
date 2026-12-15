---
id: configuracao-basica-roteador
titulo: Configuração básica de roteador (MikroTik e Cisco)
tipo: procedimento
categoria: equipamentos
nivel: intermediario
resumo: 'Do zero até a LAN navegando: IP na WAN e na LAN, rota padrão, NAT, DHCP, DNS e proteção do próprio roteador.'
sinonimos: [configurar roteador, configurar mikrotik do zero, configuração inicial, setup roteador]
tags: [mikrotik, cisco, configuracao]
relacionados: [roteador, mikrotik-routeros, cisco-ios, nat, dhcp, gateway, firewall]
---

## Quando usar

- Instalação de um roteador novo num cliente ou filial.
- Laboratório para entender como os conceitos se encaixam.

O cenário de exemplo:

| Item | Valor |
|---|---|
| WAN (link do provedor) | `ether1` / `Gi0/0` – IP `200.200.200.2/30`, gateway `200.200.200.1` |
| LAN | `ether2` / `Gi0/1` – `192.168.10.1/24` |
| DHCP para a LAN | `192.168.10.50` a `192.168.10.200` |
| DNS | `1.1.1.1` e `8.8.8.8` |

Troque pelos dados reais do link e do plano de IPs do cliente.

## Antes de começar

- Dados do link: IP fixo ou PPPoE/DHCP? Gateway? Bloco de IPs?
- Plano de IPs da LAN (e [[vlan]]s, se houver).
- Acesso ao equipamento: [[primeiro-acesso-mikrotik]] ou console no Cisco.
- Se o equipamento já tem configuração: [[backup-configuracao-roteador]].

## Passo a passo

### 1. MikroTik

```routeros
/system identity set name=RT-CLIENTE-MATRIZ

# WAN e LAN
/ip address add address=200.200.200.2/30 interface=ether1 comment="WAN provedor"
/ip address add address=192.168.10.1/24 interface=ether2 comment="LAN"

# Rota padrão (gateway do provedor)
/ip route add dst-address=0.0.0.0/0 gateway=200.200.200.1 comment="Internet"

# DNS
/ip dns set servers=1.1.1.1,8.8.8.8 allow-remote-requests=yes

# NAT de saída
/ip firewall nat add chain=srcnat out-interface=ether1 action=masquerade comment="Saida internet"

# DHCP para a LAN
/ip pool add name=pool-lan ranges=192.168.10.50-192.168.10.200
/ip dhcp-server network add address=192.168.10.0/24 gateway=192.168.10.1 dns-server=192.168.10.1
/ip dhcp-server add name=dhcp-lan interface=ether2 address-pool=pool-lan lease-time=8h
```

Proteger o próprio roteador (chain input):

```routeros
/ip firewall filter
add chain=input connection-state=established,related action=accept
add chain=input connection-state=invalid action=drop
add chain=input protocol=icmp action=accept
add chain=input in-interface=ether2 action=accept comment="LAN gerencia o roteador"
add chain=input in-interface=ether1 action=drop comment="Bloqueia o resto vindo da WAN"

# Serviços que não serão usados
/ip service disable telnet,ftp,www,api,api-ssl
/user set admin password=<SENHA_FORTE>
```

Se o link for **PPPoE**, em vez do IP fixo:

```routeros
/interface pppoe-client add name=pppoe-out1 interface=ether1 user=<USUARIO_PPPOE> password=<SENHA_PPPOE> add-default-route=yes use-peer-dns=no disabled=no
# e o masquerade usa out-interface=pppoe-out1
```

### 2. Cisco

```cisco
enable
configure terminal
 hostname RT-CLIENTE-MATRIZ
 interface GigabitEthernet0/0
  description WAN provedor
  ip address 200.200.200.2 255.255.255.252
  ip nat outside
  no shutdown
 interface GigabitEthernet0/1
  description LAN
  ip address 192.168.10.1 255.255.255.0
  ip nat inside
  no shutdown
 ip route 0.0.0.0 0.0.0.0 200.200.200.1
 ip name-server 1.1.1.1 8.8.8.8
 access-list 1 permit 192.168.10.0 0.0.0.255
 ip nat inside source list 1 interface GigabitEthernet0/0 overload
 ip dhcp excluded-address 192.168.10.1 192.168.10.49
 ip dhcp pool LAN
  network 192.168.10.0 255.255.255.0
  default-router 192.168.10.1
  dns-server 1.1.1.1 8.8.8.8
 end
write memory
```

### 3. Testar

Do próprio roteador e de um PC na LAN:

```routeros
/tool ping 200.200.200.1                       # gateway do provedor
/tool ping 8.8.8.8 src-address=192.168.10.1    # testa o NAT a partir da LAN
```

```powershell
ipconfig /renew
ping 192.168.10.1
ping 8.8.8.8
nslookup google.com
```

## Checklist

- [ ] Nome (identity/hostname) definido no padrão
- [ ] IP da WAN e rota padrão: roteador pinga o gateway do provedor
- [ ] NAT: PC da LAN pinga 8.8.8.8
- [ ] DNS: PC da LAN resolve nomes
- [ ] DHCP entregando IP, gateway e DNS corretos
- [ ] Firewall protegendo o acesso pela WAN
- [ ] Senha padrão trocada e guardada no cofre
- [ ] Serviços desnecessários desativados
- [ ] SNMP liberado para o monitoramento (veja [[adicionar-host-zabbix]])
- [ ] Backup da configuração final feito e anexado ao chamado

## Se der errado

- **Roteador não pinga o gateway do provedor**: IP/máscara errados na WAN, cabo na porta errada, ou o provedor ainda não ativou. Confira o [[arp]] da WAN.
- **Roteador navega, PCs não**: falta o masquerade/NAT ou a interface de saída na regra está errada.
- **PCs com `169.254`**: DHCP não está na interface certa. Veja [[dhcp]].
- **Navega por IP, não por nome**: [[dns]].
- Roteiro geral: [[diagnostico-sem-internet]].
