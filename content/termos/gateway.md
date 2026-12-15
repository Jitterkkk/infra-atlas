---
id: gateway
titulo: Gateway padrão
tipo: termo
categoria: redes
nivel: basico
resumo: O IP do roteador que leva seus pacotes para fora da sua rede. Sem ele você só fala com quem está na mesma sub-rede.
sinonimos: [default gateway, gateway, puerta de enlace, rota padrão, next hop]
tags: [camada-3, roteamento]
relacionados: [endereco-ip, mascara-de-rede, roteador, tabela-de-roteamento, arp, nat]
---

## O que é?

O **gateway padrão** é o "portão de saída" da rede: o [[endereco-ip]] de um [[roteador]] (ou firewall) que está na mesma sub-rede que você e que sabe chegar a outras redes.

Tecnicamente, é a **rota padrão** (`0.0.0.0/0`): "se não sei para onde vai, mando para ele".

## Como funciona?

1. O computador quer falar com `8.8.8.8`.
2. Pela [[mascara-de-rede]], vê que `8.8.8.8` **não** está na rede dele.
3. Descobre o MAC do gateway (ex.: `192.168.1.1`) via [[arp]].
4. Envia o quadro para o **MAC do gateway**, mas com o **IP de destino `8.8.8.8`** intacto.
5. O gateway consulta a [[tabela-de-roteamento]], faz [[nat]] se for saída para a internet e encaminha.

O IP de destino nunca muda no caminho (exceto no NAT); quem muda a cada salto é o MAC.

## Como age nos equipamentos?

- **Computador**: recebe o gateway pelo [[dhcp]] (opção 3, "router") ou configuração fixa.
- **[[roteador]]**: também tem o próprio gateway, que é o IP do provedor no link (ex.: rota padrão para `200.200.200.1`).
- **[[switch]] gerenciável camada 2**: precisa de `default-gateway` configurado para ser acessado de **outras** redes. Sem isso, você só gerencia ele de dentro da mesma VLAN.
- **Nuvem**: o gateway da sub-rede é virtual (na AWS, o `.1` da sub-rede). A tabela de rotas da [[vpc]] manda `0.0.0.0/0` para o Internet Gateway ou para o NAT Gateway.

## Na prática

Ver o gateway:

```powershell
ipconfig            # "Gateway Padrão"
route print 0.0.0.0
```

```bash
ip route            # linha "default via 192.168.1.1 dev eth0"
```

Configurar a rota padrão no roteador:

```routeros
# MikroTik
/ip route add dst-address=0.0.0.0/0 gateway=200.200.200.1 comment="Link principal"
```

```cisco
! Roteador Cisco
ip route 0.0.0.0 0.0.0.0 200.200.200.1
! Switch Cisco camada 2 (para gerência)
ip default-gateway 192.168.99.1
```

> [!DICA]
> No diagnóstico, **pingar o gateway é sempre o primeiro teste**. Se o gateway não responde, o problema está na sua rede local (cabo, Wi-Fi, VLAN, IP). Se responde, o problema está dali para frente.

## Problemas comuns

- **Pinga o gateway mas não sai para a internet**: problema depois dele: link do provedor, [[nat]], rota padrão do roteador ou [[dns]].
- **Duas placas de rede com gateway** (ex.: cabo + Wi-Fi, ou [[vpn]]): o Windows escolhe pela métrica e o tráfego sai pelo lado errado. Deixe gateway em uma só ou ajuste métricas.
- **Gateway fora da sub-rede**: erro de digitação ou máscara errada.
- **Switch inacessível de outra VLAN**: falta `ip default-gateway`.
- Veja também: [[diagnostico-sem-internet]].
