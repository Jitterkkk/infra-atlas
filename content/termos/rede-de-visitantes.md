---
id: rede-de-visitantes
titulo: Rede de visitantes
tipo: termo
categoria: seguranca
nivel: intermediario
resumo: Wi-Fi separado para clientes e convidados, que dá internet e mais nada. Não enxerga servidor, impressora nem os outros aparelhos.
sinonimos: [guest, rede guest, wi-fi convidados, wifi visitantes, isolamento de clientes, client isolation, portal cativo, captive portal, hotspot, voucher]
tags: [sem-fio, segmentacao]
relacionados: [wi-fi, vlan, firewall, dhcp, switch]
---

## O que é?

É uma rede separada (SSID próprio, [[vlan]] própria e regras de [[firewall]]) para quem não é da empresa. O visitante navega na internet, e a rede interna fica invisível para ele.

Sem ela, o jeito é passar a senha do Wi-Fi interno. Aí o celular de qualquer visitante, com o que quer que esteja instalado nele, fica na mesma rede do servidor com os dados dos clientes. E a senha nunca mais muda, porque trocar daria trabalho em todos os aparelhos da empresa.

> [!ANALOGIA]
> É a **sala de espera** do escritório. O visitante tem cadeira, café e banheiro (a internet), mas a porta para as salas e para o arquivo (a rede interna) fica trancada. E cada um fica na sua cadeira: um visitante não mexe na bolsa do outro (o isolamento entre aparelhos).

```anatomia
titulo: As quatro peças de uma rede de visitantes
linhas:
  - "[ssid:Escritorio-Visitantes] → [vlan:VLAN 50] → [rede:192.168.50.0/24] → [fw:só internet]"
grupos:
  ssid: SSID próprio | Nome separado no Wi-Fi, com senha própria trocada de tempos em tempos (ou portal com termo de uso).
  vlan: VLAN própria | O AP marca o tráfego desse SSID com a tag 50, e ele chega ao gateway separado do resto.
  rede: Faixa própria | Outro DHCP, outro gateway (192.168.50.1) e concessão curta, de 1 a 2 horas.
  fw: Regras | Libera internet e **bloqueia as redes internas**. No AP, **isolamento entre aparelhos** e limite de banda.
```

## Como funciona?

```cena
titulo: O que o visitante consegue (e não consegue) alcançar
equipamentos:
  - id: cel
    tipo: celular
    nome: Celular do visitante
    linhas: [192.168.50.23]
    pos: [0, 0]
  - id: cel2
    tipo: celular
    nome: Outro visitante
    linhas: [192.168.50.31]
    pos: [0, 1]
  - id: ap
    tipo: ap
    nome: Access point
    linhas: [2 SSIDs]
    pos: [1, 0.5]
  - id: gw
    tipo: firewall
    nome: Gateway
    linhas: [regras entre redes]
    pos: [2, 0.5]
  - id: net
    tipo: internet
    nome: Internet
    pos: [3, 0]
  - id: srv
    tipo: servidor
    nome: Servidor
    linhas: [192.168.1.10]
    pos: [3, 1]
cabos: [cel ~ ap, cel2 ~ ap, ap - gw (VLAN 1 + 50), gw - net, gw - srv]
areas:
  - nome: Visitantes · VLAN 50
    itens: [cel, cel2]
    cor: laranja
  - nome: Rede interna
    itens: [srv]
    cor: azul
tabelas:
  - id: regras
    titulo: Regras do gateway para a VLAN 50
    colunas: [Destino, Ação]
    linhas:
      - [DNS e DHCP do gateway, permitir]
      - [Redes internas, bloquear]
      - [Internet, permitir]
passos:
  - texto: O AP transmite duas redes, a interna e a de visitantes. Cada SSID vai para uma VLAN, e o tráfego dos visitantes sai do AP **marcado com a tag 50**.
    destaque: [ap]
  - texto: O visitante abre um site. O pacote chega ao gateway pela VLAN 50 e a regra libera a internet.
    envia: cel > ap > gw > net
    rotulo: HTTPS
    campos:
      Origem: 192.168.50.23
      VLAN: 50
      Regra: VLAN 50 → internet ✔
  - texto: "Curioso, ou infectado, o celular tenta o servidor 192.168.1.10. O gateway bloqueia: para a VLAN 50, a rede interna simplesmente não existe."
    envia: cel > ap > gw
    rotulo: SMB 445
    tipo: erro
    bloqueado: true
    campos:
      Destino: 192.168.1.10:445
      Regra: VLAN 50 → redes internas ✘
  - texto: Ele tenta então o outro visitante, que está na mesma rede. Quem barra agora é o AP, com o **isolamento entre aparelhos**.
    envia: cel > ap
    rotulo: Varredura
    tipo: erro
    bloqueado: true
  - texto: A resposta do site volta normalmente. Visitante satisfeito, rede interna invisível.
    envia: net > gw > ap > cel
    rotulo: Resposta
    tipo: resposta
```

## Como age nos equipamentos?

- **AP ou controladora**: crie o SSID de visitantes, associe à VLAN 50, ligue o **isolamento entre aparelhos** (*client isolation*), limite a banda e, se quiser, um portal com termo de uso ou voucher.
- **Porta do AP**: precisa levar as duas redes, a interna sem tag e a VLAN 50 com tag (porta *trunk*). Com switch **não gerenciável** no caminho, o mais seguro é ligar os APs direto em portas do gateway configuradas para as duas VLANs, ou trocar por um switch gerenciável.
- **Gateway/firewall**: interface da VLAN 50, DHCP próprio e regra bloqueando as faixas privadas (10.0.0.0/8, 172.16.0.0/12 e 192.168.0.0/16). Bloqueie também o acesso à gerência do próprio gateway, liberando só DNS e DHCP.

No MikroTik:

```routeros
/interface vlan add interface=ether3 name=vlan50-visitantes vlan-id=50
/ip address add address=192.168.50.1/24 interface=vlan50-visitantes
/ip pool add name=pool-visitantes ranges=192.168.50.100-192.168.50.250
/ip dhcp-server add name=dhcp-visitantes interface=vlan50-visitantes address-pool=pool-visitantes lease-time=1h
/ip dhcp-server network add address=192.168.50.0/24 gateway=192.168.50.1 dns-server=192.168.50.1

/ip firewall address-list
add list=redes-internas address=10.0.0.0/8
add list=redes-internas address=172.16.0.0/12
add list=redes-internas address=192.168.0.0/16

# Coloque estas regras ANTES das regras genéricas de accept (no Winbox, arraste para cima)
/ip firewall filter
add chain=input in-interface=vlan50-visitantes protocol=udp dst-port=53,67 action=accept comment="visitantes: DNS e DHCP"
add chain=input in-interface=vlan50-visitantes protocol=tcp dst-port=53 action=accept comment="visitantes: DNS"
add chain=input in-interface=vlan50-visitantes action=drop comment="visitantes: sem acesso ao roteador"
add chain=forward in-interface=vlan50-visitantes dst-address-list=redes-internas action=drop comment="visitantes: sem rede interna"
```

## Na prática

Teste **de um aparelho conectado na rede de visitantes**:

```powershell
ipconfig                                     # o IP deve ser 192.168.50.x, não a faixa interna
Test-NetConnection 192.168.1.10 -Port 445    # servidor: deve FALHAR (TcpTestSucceeded : False)
Test-NetConnection 192.168.1.1 -Port 443     # gerência do gateway: também deve falhar
Test-NetConnection google.com -Port 443      # internet: deve funcionar
```

> [!SITUACAO]
> **"Um cliente conectou no Wi-Fi de visitantes e a impressora do escritório apareceu no notebook dele."** A "rede de visitantes" era só **outro nome de Wi-Fi na mesma rede**.
>
> Para confirmar, conecte no SSID de visitantes e rode `ipconfig`. Se o IP for da faixa interna (192.168.1.x), não existe separação nenhuma. `Test-NetConnection 192.168.1.10 -Port 445` respondendo confirma o vazamento.
>
> Solução: VLAN própria para o SSID, DHCP próprio, regra bloqueando as redes internas e isolamento entre aparelhos no AP. Depois, repita os testes: agora o servidor e a impressora devem ficar inalcançáveis.

## Problemas comuns

- **Visitante não pega IP**: a VLAN não chega até o AP (porta sem a tag) ou o DHCP da VLAN não foi criado.
- **Pega IP mas não navega**: a regra de bloqueio também pegou o DNS. Libere DNS e DHCP **antes** do drop. Ou falta o NAT para essa faixa.
- **Senha de visitante igual há três anos**: troque periodicamente, ou use portal com voucher.
- **Visitante precisa imprimir**: crie uma exceção só para aquela impressora e só na porta dela (por exemplo, TCP 9100), em vez de liberar a rede interna.
- **Rede de visitantes derrubando a internet de todos**: limite a banda por aparelho ou para a rede toda.
