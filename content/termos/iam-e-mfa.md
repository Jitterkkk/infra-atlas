---
id: iam-e-mfa
titulo: IAM e MFA
tipo: termo
categoria: nuvem
nivel: intermediario
resumo: IAM define quem pode fazer o quê em cada recurso. MFA é o segundo fator na hora do login. Juntos, são a principal defesa das contas de nuvem.
sinonimos: [IAM, identidade e acesso, MFA, 2FA, autenticação em dois fatores, RBAC, Entra ID, Azure AD, SSO, IAM Identity Center, role, policy, menor privilégio]
tags: [nuvem, seguranca, identidade]
relacionados: [computacao-em-nuvem, acessar-console-nuvem, vpn, firewall]
---

## O que é?

**IAM (Identity and Access Management)** é o sistema de permissões da nuvem. Ele responde: *quem* (usuário, grupo, aplicação) pode fazer *o quê* (ler, criar, apagar) em *qual recurso*.

**MFA (Multi-Factor Authentication)** exige algo que você **sabe** (senha) mais algo que você **tem** (código do app autenticador, chave física, aprovação no celular).

## Como funciona?

### AWS

- **Usuário root**: o dono da conta. Use só para emergências, sempre com MFA.
- **Usuários e grupos IAM**: pessoas. Hoje o recomendado é logar via **IAM Identity Center (SSO)**.
- **Roles (funções)**: permissões que alguém (ou algum serviço) "assume" temporariamente. É assim que se acessa a conta de um cliente sem ter usuário próprio lá.
- **Policies**: documentos JSON com as permissões.

### Azure

- **Tenant (Entra ID, antigo Azure AD)**: o diretório de identidades da organização.
- **Assinatura (subscription)**: onde ficam os recursos e a cobrança.
- **RBAC**: papéis aplicados num escopo (assinatura, grupo de recursos ou recurso). Principais: **Owner**, **Contributor**, **Reader**.

### Princípio do menor privilégio

Cada pessoa recebe **só** a permissão de que precisa. Quem só consulta recebe Reader/ReadOnly. Isso limita o estrago de um erro ou de uma conta invadida.

## Como age nos equipamentos?

- **Console web**: login + MFA, depois escolha da conta/assinatura.
- **Linha de comando**: usa credenciais temporárias (SSO) ou chaves de acesso. Chaves de longa duração devem ser evitadas.
- **Recursos**: VMs podem receber uma role/identidade gerenciada para acessar outros serviços sem senha gravada.
- Também vale fora da nuvem: [[vpn]], Zabbix, firewalls e o próprio e-mail devem ter MFA.

## Na prática

```bash
# AWS: quem sou eu e em qual conta?
aws sts get-caller-identity

# AWS com SSO (configura uma vez, depois só faz login)
aws configure sso
aws sso login --profile cliente-x
aws s3 ls --profile cliente-x
```

```bash
# Azure
az login                                   # abre o navegador para login + MFA
az account list --output table             # assinaturas que você enxerga
az account set --subscription "<NOME-OU-ID-DA-ASSINATURA>"
az role assignment list --assignee <seu-email> --output table
```

> [!PERIGO]
> Nunca coloque chaves de acesso (access key, secret, token) em arquivos de código, nesta base ou em mensagens. Chave vazada em repositório é explorada em minutos.

## Problemas comuns

- **`AccessDenied` / `AuthorizationFailed`**: sua role não tem aquela permissão, ou você está na conta/assinatura errada.
- **Perdeu o celular do MFA**: só o administrador da conta (ou o processo de recuperação) resolve. Por isso, cadastre mais de um fator.
- **Login funciona no console mas não no terminal**: sessão SSO expirada (`aws sso login` / `az login` de novo) ou perfil errado.
- **Muita gente com Owner/Admin**: risco alto. Revise periodicamente.
