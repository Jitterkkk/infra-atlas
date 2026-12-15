---
id: acessar-console-nuvem
titulo: Acessar o console da nuvem (AWS / Azure)
tipo: procedimento
categoria: nuvem
nivel: basico
resumo: Entrar no painel web e na linha de comando da AWS ou Azure, na conta e região certas, com MFA.
sinonimos: [entrar na aws, entrar no azure, portal azure, console aws, login nuvem, aws cli, az cli]
tags: [nuvem, acesso, aws, azure]
relacionados: [computacao-em-nuvem, iam-e-mfa, acessar-vm-na-nuvem, vpc]
---

## Quando usar

- Consultar ou alterar recursos de nuvem da empresa ou de um cliente.
- Primeiro acesso a uma conta/assinatura nova.

## Antes de começar

- Saiba **qual** conta/assinatura e **qual região** (ex.: AWS `sa-east-1`, Azure *Brazil South*). Isso fica na página do cliente.
- Seu acesso deve ser **pessoal** e com **MFA** ([[iam-e-mfa]]). Nada de usuário compartilhado.
- Credenciais ficam no cofre de senhas da empresa.
- Instale as linhas de comando, se for usar:

```powershell
winget install Amazon.AWSCLI
winget install Microsoft.AzureCLI
```

## Passo a passo

### AWS – console web

1. Acesse o **portal de SSO** da empresa (IAM Identity Center), se existir. É o caminho recomendado: ele lista as contas a que você tem acesso.
   - Sem SSO: `https://console.aws.amazon.com` com usuário IAM (ID da conta + usuário + senha).
2. Faça o MFA.
3. Escolha a **conta** e a **role** (ex.: `ReadOnly` para consulta, `Admin` só se precisar alterar).
4. No canto superior direito, confira a **região**.
5. Para acessar conta de cliente com *switch role*: menu do usuário → **Switch role** → ID da conta + nome da role.

### AWS – linha de comando

```bash
aws configure sso                       # uma vez: cria o perfil (ex.: cliente-x)
aws sso login --profile cliente-x       # a cada sessão (abre o navegador)
aws sts get-caller-identity --profile cliente-x
aws ec2 describe-instances --profile cliente-x --region sa-east-1 --output table
```

### Azure – portal web

1. Acesse `https://portal.azure.com`.
2. Faça login com sua conta e o MFA.
3. Se tiver acesso a vários diretórios: ícone de engrenagem → **Diretórios + assinaturas** → escolha o tenant do cliente.
4. Use o filtro de **assinatura** e procure por *Grupos de recursos* ou pelo nome do recurso.

### Azure – linha de comando

```bash
az login                                         # abre o navegador
az login --tenant <tenant-id-ou-dominio>         # para um tenant específico
az account list --output table
az account set --subscription "<NOME-OU-ID>"
az vm list --show-details --output table
```

## Checklist

- [ ] Entrei com acesso pessoal e MFA
- [ ] Conferi a conta/assinatura certa
- [ ] Conferi a região certa
- [ ] Usei a permissão mínima necessária (leitura, se for só consulta)
- [ ] Ao terminar: saí da sessão e não deixei recursos de teste ligados

## Se der errado

- **"Não vejo os recursos"**: região errada (AWS) ou filtro de assinatura/diretório (Azure).
- **AccessDenied / AuthorizationFailed**: sua role não tem permissão; peça o acesso certo, não use a conta de outra pessoa.
- **SSO expirado no terminal**: `aws sso login` / `az login` de novo.
- **Perdeu o MFA**: acione o administrador da conta.
