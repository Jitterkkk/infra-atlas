---
id: fundamentos-de-redes
titulo: Fundamentos de redes
tipo: modulo
categoria: redes
ordem: 1
resumo: A base de tudo. Do modelo OSI ao NAT, na ordem em que um conceito depende do outro.
itens:
  - modelo-osi
  - endereco-mac
  - endereco-ip
  - mascara-de-rede
  - gateway
  - arp
  - dhcp
  - dns
  - tcp-udp-portas
  - vlan
  - wi-fi
  - nat
  - tabela-de-roteamento
---

## Objetivo

Entender **como um pacote sai do seu computador e chega no destino**, e conseguir explicar cada etapa.

## Como estudar

Siga a ordem. Cada termo usa os anteriores: não dá para entender o [[gateway]] sem saber [[mascara-de-rede]], nem o [[nat]] sem saber [[endereco-ip]].

Em cada página, rode os comandos da seção **Na prática** na sua própria máquina.

## Ao terminar você consegue

- Ler um `ipconfig /all` e dizer se está tudo certo
- Calcular rede, broadcast e hosts de um IP com máscara
- Explicar por que "pinga o IP mas não abre pelo nome"
- Planejar VLANs e faixas de IP de um escritório
