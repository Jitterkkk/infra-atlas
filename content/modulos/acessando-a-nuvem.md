---
id: acessando-a-nuvem
titulo: Acessando a nuvem
tipo: modulo
categoria: nuvem
ordem: 3
resumo: Conceitos de nuvem, identidade e rede virtual, até entrar no console e conectar numa VM de cliente.
itens:
  - computacao-em-nuvem
  - iam-e-mfa
  - microsoft-365
  - vpc
  - security-group
  - acessar-console-nuvem
  - ssh
  - rdp
  - acessar-vm-na-nuvem
---

## Objetivo

Entrar no ambiente de nuvem certo (conta, assinatura, região), entender como a rede está montada e conectar numa VM, com segurança.

## Pré-requisito

[[endereco-ip]], [[mascara-de-rede]], [[firewall]] e [[tcp-udp-portas]].

## Regras de ouro

1. Acesso **pessoal** e com **MFA**, nunca usuário compartilhado.
2. Confira **conta e região** antes de qualquer ação.
3. Use a **menor permissão** que resolve.
4. Nada de [[ssh]]/[[rdp]] aberto para `0.0.0.0/0`.
5. Não deixe recurso de teste ligado: na nuvem, tudo cobra.

## Ao terminar você consegue

- Entrar no console AWS/Azure e na linha de comando de um cliente
- Explicar a diferença entre sub-rede pública e privada
- Descobrir por que uma VM não aceita conexão
