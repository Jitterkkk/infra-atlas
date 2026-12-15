---
id: troubleshooting-do-dia-a-dia
titulo: Troubleshooting do dia a dia
tipo: modulo
categoria: diagnostico
ordem: 5
resumo: As ferramentas e o raciocínio para descobrir onde um problema de rede está, rápido e com evidências.
itens:
  - modelo-osi
  - ping-icmp
  - traceroute
  - comandos-de-rede
  - dns
  - diagnostico-sem-internet
  - tratar-alerta-zabbix
---

## Objetivo

Ter um **método**: em vez de tentar coisas aleatórias, isolar o problema camada por camada e chegar na causa com evidências para o chamado.

## O raciocínio em uma frase

Quem está afetado → o que não funciona → desde quando → teste de baixo para cima ([[modelo-osi]]) até achar a primeira camada que falha.

## Ao terminar você consegue

- Dizer em poucos minutos se o problema é da máquina, da rede local, do link ou do serviço
- Ler a saída de `ping`, `tracert` e `nslookup` com segurança
- Registrar um diagnóstico que outra pessoa consegue continuar
