---
id: configuracao-basica-roteador
titulo: Configuração básica de roteador (MikroTik, Cisco e Wi-Fi doméstico)
tipo: procedimento
categoria: equipamentos
nivel: intermediario
resumo: 'Do zero até a LAN navegando: IP na WAN e na LAN, rota padrão, NAT, DHCP, DNS e proteção do próprio roteador. Inclui o roteador Wi-Fi comum, configurado pelo painel web.'
sinonimos: [configurar roteador, configurar mikrotik do zero, configuração inicial, setup roteador, configurar roteador wifi, painel do roteador, 192.168.0.1]
tags: [mikrotik, cisco, configuracao, wi-fi]
relacionados: [roteador, mikrotik-routeros, cisco-ios, nat, dhcp, gateway, firewall, wi-fi, rede-de-visitantes]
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

### 3. Roteador Wi-Fi doméstico (painel web)

Em loja, consultório e escritório pequeno o roteador costuma ser o Wi-Fi comum de prateleira, configurado pelo navegador. As marcas mudam o desenho, mas o caminho é quase sempre o mesmo:

1. **Cabos**: o cabo da ONU/modem do provedor vai na porta **WAN** (normalmente azul ou escrita "Internet"). As portas **LAN** (amarelas) são para os computadores. ONU numa porta LAN é o erro clássico: o LED de internet nunca acende.
2. **Endereço do painel**: ligue um notebook numa LAN, rode `ipconfig` e abra no navegador o **Gateway Padrão** (`192.168.0.1`, `192.168.1.1` ou `10.0.0.1` são os mais comuns). O endereço e a senha de fábrica também ficam na **etiqueta** embaixo do aparelho.
3. **Senha do administrador**: o primeiro acesso pede para criar uma. Use `<SENHA_FORTE>` e guarde no cofre de senhas junto com o nome do cliente.
4. **Internet (WAN)**: escolha o tipo de conexão. Fibra residencial e comercial costuma ser **PPPoE** (usuário e senha que estão no contrato ou na ficha de instalação); cabo e alguns modems entregam **IP dinâmico**; link dedicado usa **IP estático**. O botão "Detectar" da maioria dos painéis descobre o tipo sozinho.
5. **Wi-Fi**: troque o nome de fábrica por um que identifique o lugar, segurança **WPA2/WPA3-Personal** (nunca "Aberta" ou WEP) e senha de 12 caracteres ou mais. Veja [[wi-fi]].
6. **Desligue o WPS**: o PIN de 8 dígitos cai por força bruta em poucas horas.
7. **Reserva de DHCP** para impressora, DVR e relógio de ponto: eles sempre pegam o mesmo IP sem precisar de IP fixo no aparelho. Veja [[dhcp]].
8. **Rede de convidados** para clientes e visitantes, sem acesso à rede local. Veja [[rede-de-visitantes]].
9. **Sistema**: atualize o firmware, desligue o gerenciamento remoto (acesso ao painel pela internet) e faça o backup da configuração.

Os menus mudam de nome conforme a marca:

| O que você procura | Nomes comuns no painel |
|---|---|
| Tipo de conexão do provedor | Internet, WAN, Rede > WAN |
| Nome e senha do Wi-Fi | Wi-Fi, Wireless, Rede sem fio |
| Faixa de IP e reservas | LAN, DHCP, Reserva de endereço |
| Abrir porta para câmera ou sistema | Redirecionamento de portas, Servidor virtual, Port forwarding, NAT |
| Wi-Fi de visitantes | Rede de convidados, Guest network |
| Firmware, backup e reinício | Sistema, Ferramentas, Gerenciamento |

> [!DICA]
> Antes de redirecionar uma porta, olhe o IP da WAN no painel. Se começar com `100.64` a `100.127`, o provedor usa CGNAT e nenhum redirecionamento funciona: peça um IP público ao provedor. E nunca redirecione a porta do RDP (`3389`): para acessar computadores de fora, use [[vpn]].

### 4. Testar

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
- [ ] Roteador Wi-Fi: WPS desligado, Wi-Fi em WPA2/WPA3 e rede de convidados isolada

## Se der errado

- **Painel diz "falha na autenticação PPPoE"** (LED de internet laranja): usuário ou senha do contrato digitados errado. Confira letra por letra, inclusive o que vem depois do `@`.
- **PPPoE "desconectado", sem resposta do provedor**: o pedido nem chega. Olhe a ONU: LOS vermelho é fibra sem sinal; PON piscando é ONU não cadastrada. Ver [[onu-fibra-optica]].
- **Roteador não pinga o gateway do provedor**: IP/máscara errados na WAN, cabo na porta errada, ou o provedor ainda não ativou. Confira o [[arp]] da WAN.
- **Roteador navega, PCs não**: falta o masquerade/NAT ou a interface de saída na regra está errada.
- **PCs com `169.254`**: DHCP não está na interface certa. Veja [[dhcp]].
- **Navega por IP, não por nome**: [[dns]].
- Roteiro geral: [[diagnostico-sem-internet]].
