---
id: roteadores-e-configuracoes
titulo: Roteadores e configurações
tipo: modulo
categoria: equipamentos
ordem: 2
resumo: Como funcionam roteadores e switches, como acessar MikroTik e Cisco, e como configurar com segurança.
itens:
  - roteador
  - tabela-de-roteamento
  - switch
  - mikrotik-routeros
  - cisco-ios
  - firewall
  - nat
  - onu-fibra-optica
  - failover-de-internet
  - primeiro-acesso-mikrotik
  - backup-configuracao-roteador
  - configuracao-basica-roteador
---

## Objetivo

Chegar num roteador ou switch de cliente, entender o que ele faz e alterar a configuração **sem derrubar nada**.

## Pré-requisito

[[fundamentos-de-redes|Fundamentos de redes]], principalmente [[endereco-ip]], [[mascara-de-rede]] e [[gateway]].

## Regras de ouro

1. **Backup antes de mexer**: [[backup-configuracao-roteador]].
2. **Safe Mode** no MikroTik, `reload in 10` no Cisco.
3. **Confirme o equipamento** (nome/identity) antes de qualquer comando.
4. **Teste depois** e registre o que foi feito no chamado.

## Ao terminar você consegue

- Acessar MikroTik pelo Winbox (inclusive pelo MAC) e Cisco por SSH
- Levantar interfaces, IPs, rotas, NAT e firewall de um roteador desconhecido
- Montar um roteador do zero com internet, DHCP e proteção básica
