---
id: iam-e-mfa
titulo: IAM e MFA
tipo: termo
categoria: nuvem
nivel: intermediario
resumo: IAM define quem pode fazer o quê em cada recurso. MFA é o segundo fator na hora do login. Juntos, são a principal defesa das contas de nuvem.
sinonimos: [IAM, identidade e acesso, MFA, 2FA, autenticação em dois fatores, RBAC, Entra ID, Azure AD, SSO, IAM Identity Center, role, policy, menor privilégio]
tags: [nuvem, seguranca, identidade]
relacionados: [computacao-em-nuvem, acessar-console-nuvem, vpn, firewall, microsoft-365]
---

## O que é?

**IAM (Identity and Access Management)** é o sistema de permissões da nuvem. Ele responde: *quem* (usuário, grupo, aplicação) pode fazer *o quê* (ler, criar, apagar) em *qual recurso*.

**MFA (Multi-Factor Authentication)** exige algo que você **sabe** (senha) mais algo que você **tem** (código do app autenticador, chave física, aprovação no celular).

> [!ANALOGIA]
> O **IAM** é o **crachá com permissões**: o crachá do estagiário abre a sala dele, o do TI abre também o CPD. O **MFA** é exigir o **crachá + a digital**. Se alguém roubar o crachá (a senha), sem o dedo (o celular) não entra.

```anatomia
titulo: Desmontando uma permissão (política da AWS)
linhas:
  - '"Effect": "[ef:Allow]",'
  - '"Action": [ "[ac:ec2:StartInstances]", "[ac:ec2:StopInstances]" ],'
  - '"Resource": "[rc:arn:aws:ec2:sa-east-1:123456789012:instance/*]",'
  - '"Condition": { "Bool": { "[cd:aws:MultiFactorAuthPresent]": "true" } }'
grupos:
  ef: Efeito | **Allow** permite, **Deny** nega. Um Deny explícito sempre vence qualquer Allow.
  ac: Ações | O que pode ser feito. Aqui, só ligar e desligar VMs. Nada de apagar.
  rc: Recurso | Em quais itens vale. sa-east-1 é a região de São Paulo e o número é a conta.
  cd: Condição | Só vale se a pessoa entrou **com MFA**.
rodape: Comece sempre pelo **mínimo necessário** e vá liberando. O contrário (dar Administrator "só por enquanto") é como os incidentes começam.
```

## Como funciona?

### AWS

- **Usuário root**: o dono da conta. Use só para emergências, sempre com MFA.
- **Usuários e grupos IAM**: pessoas. Hoje o recomendado é logar via **IAM Identity Center (SSO)**.
- **Roles (funções)**: permissões que alguém (ou algum serviço) "assume" temporariamente. É assim que se acessa a conta de um cliente sem ter usuário próprio lá.
- **Policies**: documentos JSON com as permissões.

### Azure

- **Tenant (Entra ID, antigo Azure AD)**: o diretório de identidades da organização. É o mesmo cadastro usado pelo [[microsoft-365]].
- **Assinatura (subscription)**: onde ficam os recursos e a cobrança.
- **RBAC**: papéis aplicados num escopo (assinatura, grupo de recursos ou recurso). Principais: **Owner**, **Contributor**, **Reader**.

### Princípio do menor privilégio

Cada pessoa recebe **só** a permissão de que precisa. Quem só consulta recebe Reader/ReadOnly. Isso limita o estrago de um erro ou de uma conta invadida.

```cena
titulo: Senha, MFA e permissão, cada um na sua etapa
equipamentos:
  - id: usr
    tipo: pessoa
    nome: Você
    pos: [0, 0]
  - id: cel
    tipo: celular
    nome: App autenticador
    pos: [0, 1]
  - id: con
    tipo: nuvem
    nome: Console da nuvem
    pos: [1, 0]
  - id: bot
    tipo: pessoa
    nome: Quem roubou a senha
    pos: [1, 1]
  - id: vm
    tipo: vm
    nome: VM de produção
    pos: [2, 0]
  - id: db
    tipo: servidor
    nome: Banco de dados
    pos: [2, 1]
cabos: [usr - con, cel ~ usr, bot - con, con - vm, con - db]
passos:
  - texto: Você entra no console com usuário e senha. A senha confere, mas a conta exige **MFA**.
    envia: usr > con
    rotulo: usuário + senha
    campos:
      Etapa: 1 · algo que você sabe (senha)
  - texto: O app no celular mostra um código de 6 dígitos que muda a cada 30 segundos.
    envia: cel > usr
    rotulo: "482 913"
    tipo: resposta
    campos:
      Etapa: 2 · algo que você tem (celular)
  - texto: Você digita o código. Agora sim está dentro do console.
    envia: usr > con
    rotulo: "482 913"
    tipo: resposta
  - texto: "Você pede para **reiniciar a VM**. O IAM confere a sua política: ação permitida."
    envia: con > vm
    rotulo: Reiniciar
    campos:
      Ação: ec2:RebootInstances
      Resultado: permitido
  - texto: "Você tenta **apagar o banco**. A sua política não inclui essa ação: **AccessDenied**. Assim um clique errado (ou um invasor com o seu acesso) não destrói tudo."
    envia: con > db
    rotulo: Excluir
    tipo: erro
    bloqueado: true
    campos:
      Ação: rds:DeleteDBInstance
      Resultado: AccessDenied
  - texto: Alguém conseguiu a sua senha num vazamento e tenta entrar. Passa da primeira etapa, mas para no MFA, porque o celular está com você.
    envia: bot > con
    rotulo: senha vazada
    tipo: erro
    bloqueado: true
```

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

> [!SITUACAO]
> **"Troquei de celular e perdi o MFA."** Não desative o MFA da conta "só para resolver".
>
> - **Usuário comum**: um administrador remove o dispositivo antigo (AWS: IAM → usuário → *Security credentials*; Microsoft Entra: *Métodos de autenticação* do usuário) e a pessoa cadastra o celular novo no próximo login.
> - **Conta root / Administrador Global**: use os **códigos de recuperação** guardados no cofre de senhas no dia da configuração. Sem eles, é processo de recuperação com o suporte do provedor, que demora.
>
> Prevenção: cadastre **dois** métodos de MFA para as contas críticas.

## Problemas comuns

- **`AccessDenied` / `AuthorizationFailed`**: sua role não tem aquela permissão, ou você está na conta/assinatura errada.
- **Perdeu o celular do MFA**: só o administrador da conta (ou o processo de recuperação) resolve. Por isso, cadastre mais de um fator.
- **Login funciona no console mas não no terminal**: sessão SSO expirada (`aws sso login` / `az login` de novo) ou perfil errado.
- **Muita gente com Owner/Admin**: risco alto. Revise periodicamente.
