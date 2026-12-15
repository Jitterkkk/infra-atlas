---
id: zabbix-de-clientes
titulo: Monitoramento de clientes com Zabbix
tipo: modulo
categoria: monitoramento
ordem: 4
resumo: Como o Zabbix coleta dados, como chegar no monitoramento de cada cliente e como tratar e cadastrar o que é monitorado.
itens:
  - zabbix
  - zabbix-itens-e-triggers
  - snmp
  - zabbix-proxy
  - vpn
  - acessar-zabbix-de-cliente
  - tratar-alerta-zabbix
  - adicionar-host-zabbix
---

## Objetivo

Usar o Zabbix no dia a dia: achar rapidamente o que está acontecendo num cliente, entender **por que** um alerta disparou e manter o monitoramento em dia.

## Pré-requisito

[[ping-icmp]], [[tcp-udp-portas]] e [[firewall]].

## Dica

Crie a página de cada cliente em `content/_local/clientes/` com `npm run novo -- cliente <id> "<Nome>"`. Ela fica só na sua máquina e reúne: VPN, URL do Zabbix, host group, proxy e particularidades. Senhas continuam no cofre.

## Ao terminar você consegue

- Entrar no Zabbix de qualquer cliente e filtrar só os problemas dele
- Ler uma trigger e explicar o alerta
- Diagnosticar host sem dados (agente, SNMP ou proxy)
- Cadastrar um servidor ou switch novo no grupo e proxy certos
