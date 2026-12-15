---
id: microsoft-365
titulo: Microsoft 365 e Entra ID
tipo: termo
categoria: nuvem
nivel: basico
resumo: Pacote da Microsoft em nuvem (e-mail, arquivos, Teams e Office) com o Entra ID como cadastro de usuários e login. Em escritório pequeno, costuma substituir o servidor local.
sinonimos: [M365, Office 365, O365, Entra ID, Azure AD, Exchange Online, SharePoint, OneDrive, Teams, Intune, Defender para Empresas, Business Standard, Business Premium, tenant, locatário, dsregcmd]
tags: [saas, identidade, colaboracao]
relacionados: [computacao-em-nuvem, active-directory, iam-e-mfa, backup, ransomware]
---

## O que é?

O Microsoft 365 é um **SaaS** ([[computacao-em-nuvem]]): você paga por usuário, por mês, e a Microsoft cuida dos servidores. Cada empresa tem o seu **tenant** (locatário), com o próprio domínio (`empresa.com.br`).

| Peça | Substitui | Para quê |
|---|---|---|
| **Exchange Online** | Servidor ou hospedagem de e-mail | E-mail, agenda e contatos |
| **SharePoint** | Pastas compartilhadas do servidor | Arquivos da equipe, com permissão por área |
| **OneDrive** | "Meus Documentos" | Arquivos pessoais, sincronizados no PC |
| **Teams** | Chat e reuniões | Conversas, reuniões e arquivos de equipe |
| **Entra ID** (antigo Azure AD) | Parte do [[active-directory]] | Usuários, senhas, MFA e login nos PCs |
| **Defender para Empresas** | Antivírus avulso em cada PC | Antivírus/EDR com console central |
| **Intune** | Parte das GPOs | Políticas e gestão dos computadores e celulares |

Os planos *Business* (até 300 usuários) mudam no que incluem: o **Basic** tem só a versão web do Office, o **Standard** inclui o Office instalado no PC, e o **Premium** soma Intune, acesso condicional e Defender para Empresas.

> [!ANALOGIA]
> Ter servidor próprio é ter **cozinha própria** no escritório: você compra o fogão, conserta a geladeira e limpa tudo. O Microsoft 365 é um **restaurante por assinatura**: a cozinha é deles, você paga por pessoa e só se preocupa com o que pede. Se o fogão do restaurante quebra, o problema é deles. Mas se você entrega a chave da sua mesa para qualquer um (senha fraca, sem MFA), o problema continua sendo seu.

```camadas
titulo: O que vai para a nuvem e o que fica no escritório
camadas:
  - nome: Nuvem (Microsoft 365)
    itens: [E-mail e agenda, Arquivos no SharePoint e OneDrive, Login e MFA no Entra ID, Console do antivírus]
    nota: Nada de servidor para comprar, manter ou atualizar. Acesso de qualquer lugar, com MFA.
  - nome: Outra nuvem
    itens: [Backup do Microsoft 365]
    nota: Uma cópia fora da Microsoft, contra exclusão acidental e ransomware.
  - nome: Escritório
    itens: [Links e gateway, Switch e APs, Nobreak, Impressoras, HD de backup desconectado]
    nota: O que é físico continua local.
  - nome: Confirmar antes
    tag: pode mudar tudo
    itens: [Sistema com banco de dados no servidor]
    nota: Se um sistema (jurídico, contábil, ERP) roda instalado no servidor e não tem versão em nuvem, o caminho vira híbrido.
rodape: A nuvem entra onde fica mais barata e mais segura que manter equipamento. O resto continua no escritório.
```

## Como funciona?

```cena
titulo: Abrindo um arquivo de casa, com login e MFA
equipamentos:
  - id: nb
    tipo: notebook
    nome: Notebook em casa
    pos: [0, 0]
  - id: inv
    tipo: pessoa
    nome: Senha vazada
    pos: [0, 1]
  - id: net
    tipo: internet
    nome: Internet
    pos: [1, 0.5]
  - id: entra
    tipo: nuvem
    nome: Entra ID
    linhas: [login + MFA]
    pos: [2, 0]
  - id: cel
    tipo: celular
    nome: Celular da Ana
    linhas: [Authenticator]
    pos: [2, 1]
  - id: sp
    tipo: nuvem
    nome: SharePoint
    linhas: [arquivos da equipe]
    pos: [3, 0]
cabos: [nb - net, inv - net, net - entra, net - sp, entra ~ cel]
passos:
  - texto: Sábado, a Ana precisa de um contrato. Com servidor local, seria VPN até o escritório, e se o servidor ou o link do escritório estivessem fora, nada feito. Agora ela abre o SharePoint pelo navegador ou pelo OneDrive.
    envia: nb > net > sp
    rotulo: Abrir arquivo
  - texto: O SharePoint não sabe quem ela é e a manda para o **Entra ID**. Usuário e senha conferem...
    envia: nb > net > entra
    rotulo: usuário + senha
    campos:
      Conta: ana.souza@empresa.com.br
  - texto: "...mas a conta exige **MFA**. Chega uma notificação no celular, e a Ana digita o número que aparece na tela."
    envia: entra > cel
    rotulo: Aprovar?
    tipo: resposta
  - texto: Com senha e MFA, o Entra entrega um token, e o SharePoint libera **só as pastas que o grupo dela pode ver**.
    envia: sp > net > nb
    rotulo: Contrato.docx
    tipo: resposta
    campos:
      Permissão: grupo Financeiro
      Versões: cada salvamento guarda uma versão
  - texto: Alguém tenta entrar na conta dela com uma senha vazada. Passa da senha e para no MFA, porque o celular está com a Ana. A tentativa aparece no relatório de entradas.
    envia: inv > net > entra
    rotulo: senha vazada
    tipo: erro
    bloqueado: true
```

## Como age nos equipamentos?

- **Computadores**: entram no Entra ID em *Configurações → Contas → Acessar trabalho ou escola*. Precisa de Windows **Pro** ou superior (o Home não ingressa). Com o Intune, isso pode ser automático.
- **Transição com AD local**: o *Entra Connect* sincroniza os usuários do AD com o Entra ID (mesma senha nos dois), enquanto o servidor ainda existe.
- **OneDrive**: *Arquivos sob demanda* economiza disco; *Backup de pastas* leva Área de Trabalho e Documentos para a nuvem.
- **Impressoras**: continuam locais, instaladas pelo IP (pelo Intune ou na mão, já que sem AD não há GPO).
- **MFA de graça**: os *Padrões de segurança* do Entra ID ligam MFA para todos sem custo. Regras mais finas (acesso condicional) exigem Entra ID P1, que vem no Business Premium.
- **Portais**: `admin.microsoft.com` (licenças e usuários), `entra.microsoft.com` (identidade e MFA), `security.microsoft.com` (Defender) e `intune.microsoft.com` (dispositivos).
- **Retenção não é backup**: a lixeira do SharePoint e do OneDrive guarda itens por 93 dias, e uma biblioteca pode ser restaurada para qualquer momento dos últimos 30 dias. Para mais que isso, ou contra um ataque à conta de administrador, use [[backup]] separado.
- **Migração de arquivos**: o *SharePoint Migration Tool* copia as pastas do servidor mantendo as permissões. A cópia grande roda antes, em segundo plano. No dia da virada, as pastas antigas ficam só leitura e só o que mudou é sincronizado.

## Na prática

```powershell
dsregcmd /status      # o PC está no Entra ID? Em qual tenant? O usuário tem token?
```

```anatomia
titulo: O que olhar no dsregcmd /status
linhas:
  - "AzureAdJoined : [join:YES]"
  - "DomainJoined : [dom:NO]"
  - "TenantName : [tenant:Empresa Ltda]"
  - "AzureAdPrt : [prt:YES]"
grupos:
  join: No Entra ID | YES = o PC está ingressado no Entra ID e aceita login com a conta da empresa.
  dom: No AD local | YES nos dois = **híbrido** (AD local + Entra). YES só aqui = só AD local.
  tenant: Tenant | Em qual "empresa" da Microsoft o PC está.
  prt: Token de login | YES = o usuário tem o token que abre Office, Teams e SharePoint sem pedir senha de novo.
```

Listando usuários pelo PowerShell (módulo Microsoft Graph):

```powershell
Connect-MgGraph -Scopes "User.Read.All"
Get-MgUser -All -Property DisplayName,UserPrincipalName,AccountEnabled |
  Select-Object DisplayName, UserPrincipalName, AccountEnabled
```

> [!SITUACAO]
> **"Apaguei sem querer a pasta Clientes 2026 do SharePoint."** Calma, existem três redes de proteção:
>
> 1. **Lixeira do site**: no SharePoint, *Lixeira* no menu do site. Selecione a pasta e clique em *Restaurar*.
> 2. **Lixeira de segundo estágio**: se a primeira foi esvaziada, um administrador do site encontra o item no fim da página da lixeira (*Lixeira de segundo estágio*). O total das duas é de 93 dias.
> 3. **Restaurar a biblioteca**: se muitos arquivos foram apagados ou estragados (por exemplo, por um ransomware que sincronizou), *Configurações → Restaurar esta biblioteca* volta tudo para um momento dos últimos 30 dias.
>
> Passou disso, só o backup separado salva. Por isso ele faz parte do projeto, e não é opcional.

## Problemas comuns

- **Pede senha toda hora ou o Outlook não conecta depois do MFA**: Office antigo sem autenticação moderna. Atualize o Office e limpe as credenciais salvas no *Gerenciador de Credenciais*.
- **OneDrive "processando alterações" para sempre**: caminho longo demais, caracteres inválidos ou biblioteca enorme sincronizada inteira. Sincronize só as pastas necessárias (*Adicionar atalho a Meus arquivos*).
- **Funcionário desligado continua com licença paga**: bloqueie o login, converta a caixa em **caixa compartilhada** (até 50 GB não precisa de licença) e remova a licença.
- **Administrador global usado no dia a dia**: crie uma conta separada só para administração, com MFA forte.
- **Sistema local esquecido**: descobrir na virada que o sistema jurídico usa um banco no servidor. Confirme isso na [[checklist-visita-tecnica]].
