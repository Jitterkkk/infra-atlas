---
id: servidores-fundamentos
titulo: 'Servidores: o que são e como trabalhar neles'
tipo: modulo
categoria: servidores
ordem: 7
resumo: O que é um servidor, Windows Server e Linux, como entrar neles, serviços, logs, pastas compartilhadas, discos em RAID, iDRAC e virtualização.
itens:
  - servidor
  - windows-server
  - linux-servidor
  - rdp
  - ssh
  - servicos-do-sistema
  - logs-do-sistema
  - active-directory
  - servidor-de-arquivos
  - raid
  - idrac-ilo
  - virtualizacao
---

## Objetivo

Entender o que um servidor faz numa empresa e conseguir **trabalhar dentro dele** com segurança: entrar, ver o que roda, ler o que aconteceu e saber de que ele depende (discos, placa de gerência, hypervisor).

## Pré-requisito

[[endereco-ip]], [[dns]] e [[tcp-udp-portas]]. Os servidores conversam com tudo por IP e porta.

## Ao terminar você consegue

- Explicar a um cliente o que o servidor dele faz e por que ele precisa de nobreak, RAID, backup e monitoramento
- Entrar num Windows Server (RDP, PowerShell remoto) e num Linux (SSH) e se achar lá dentro
- Dizer se o problema é o **servidor** ou um **serviço**, e ler no log o motivo
- Dar e tirar acesso a uma pasta compartilhada do jeito certo, por grupo
- Reconhecer um RAID degradado e chegar num servidor travado pela iDRAC/iLO
