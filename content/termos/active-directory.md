---
id: active-directory
titulo: Active Directory (AD) e GPO
tipo: termo
categoria: servidores
nivel: intermediario
resumo: Diretório da Microsoft que centraliza usuários, computadores, senhas e regras de uma empresa. O servidor que o roda é o controlador de domínio (DC).
sinonimos: [AD, AD DS, domínio, controlador de domínio, DC, GPO, política de grupo, group policy, OU, unidade organizacional, Kerberos, LDAP, ingressar no domínio, relação de confiança, usuário bloqueado]
tags: [windows, identidade, servidores]
relacionados: [dns, dhcp, microsoft-365, iam-e-mfa, rdp, virtualizacao, windows-server, servidor-de-arquivos, servidor]
---

## O que é?

O **Active Directory** (AD DS) é o cadastro central de uma rede Windows. Nele ficam os **usuários**, os **computadores**, os **grupos** e as **OUs** (pastas para organizar tudo). O servidor que guarda e responde por esse cadastro é o **controlador de domínio (DC)**.

Com AD, a pessoa usa **o mesmo login em qualquer PC** da empresa, desativar um funcionário é desativar **uma** conta, e as configurações chegam sozinhas nas máquinas pelas **GPOs** (políticas de grupo): mapear a unidade de rede, instalar impressora, exigir senha forte, bloquear a tela.

> [!ANALOGIA]
> O AD é a **portaria com o cadastro central do prédio**. Em vez de cada sala ter sua própria lista de chaves (as contas locais em cada PC), existe um cadastro só: quem é quem, de que setor é, que salas pode abrir. O **controlador de domínio** é o porteiro que confere o crachá. A **GPO** é o regulamento interno, aplicado automaticamente a todo mundo que entra.

```anatomia
titulo: Desmontando o "endereço" de um usuário no AD
linhas:
  - DN: "[cn:CN=Ana Souza],[ou:OU=Financeiro],[ou:OU=Usuarios],[dc:DC=empresa,DC=local]"
  - Login: '[dom:EMPRESA]\[usr:ana.souza]  ou  [usr:ana.souza]@[dc:empresa.local]'
grupos:
  cn: Objeto | O próprio usuário (CN = *common name*).
  ou: Unidade organizacional | A "pasta" onde ele está. GPOs e permissões de administração são aplicadas por OU.
  dc: Domínio | empresa.local, escrito em partes no DN.
  dom: Domínio no login | O nome curto do domínio (NetBIOS), antes da barra invertida.
  usr: Usuário | O nome de login.
```

## Como funciona?

O AD depende de outros serviços, e é aí que mora a maioria dos problemas:

| Peça | Para quê | Porta |
|---|---|---|
| [[dns]] | Os PCs acham o DC perguntando ao DNS do domínio | 53 |
| Kerberos | Autentica o login. Exige relógios com no máximo **5 minutos** de diferença | 88 |
| LDAP | Consultas ao cadastro | 389 |
| SMB | GPOs e scripts de logon são lidos da pasta SYSVOL do DC | 445 |
| [[dhcp]] | Em escritório pequeno, costuma rodar no mesmo servidor | 67 |

```cena
titulo: Ligando o PC numa rede com AD (e o dia em que o servidor cai)
equipamentos:
  - id: pc
    tipo: pc
    nome: PC da Ana
    linhas: [ana.souza]
    pos: [0, 0]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0]
  - id: dc
    tipo: servidor
    nome: Servidor (DC)
    linhas: [AD · DNS · DHCP · arquivos, 192.168.1.10]
    pos: [2, 0]
  - id: imp
    tipo: impressora
    nome: Impressora
    linhas: [192.168.1.50]
    pos: [2, 1]
cabos: [pc - sw, sw - dc, sw - imp]
passos:
  - texto: O PC liga e recebe IP do servidor, que também é o DHCP. Detalhe importante, o **DNS** entregue é o próprio DC.
    envia: dc > sw > pc
    rotulo: IP + DNS
    tipo: resposta
    campos:
      IP: 192.168.1.20
      DNS: 192.168.1.10 (o DC)
  - texto: Para achar o controlador de domínio, o PC pergunta ao DNS quem é o DC de empresa.local (um registro **SRV**). Se o DNS do PC fosse 8.8.8.8, essa pergunta não teria resposta.
    envia: pc > sw > dc
    rotulo: DNS SRV
    campos:
      Pergunta: _ldap._tcp.dc._msdcs.empresa.local
      Resposta: srv01.empresa.local (192.168.1.10)
  - texto: A Ana digita usuário e senha. O DC confere pelo **Kerberos** e entrega um "ingresso" que vale para todos os recursos do domínio.
    envia: pc > sw > dc
    rotulo: Login
    campos:
      Protocolo: Kerberos (porta 88)
      Relógio: até 5 minutos de diferença
  - texto: "Vêm as **GPOs**. A unidade P: aparece com as pastas do setor, a impressora é instalada e a política de senha é aplicada."
    envia: dc > sw > pc
    rotulo: GPOs
    tipo: resposta
    campos:
      Unidade P: '\\srv01\Financeiro'
      Impressora: porta TCP/IP 192.168.1.50
      Política: senha com 12+ caracteres
  - texto: A Ana imprime. O PC fala direto com a impressora, pelo IP.
    envia: pc > sw > imp
    rotulo: Impressão
  - texto: "O servidor, único e antigo, para. Quem já estava logado segue com a sessão, mas a unidade P: some, ninguém recebe IP novo quando a concessão vence e quem nunca entrou naquele PC não consegue logar. **AD, DNS, DHCP e arquivos num servidor só formam um ponto único de falha.**"
    envia: pc > sw > dc
    rotulo: "Abrir P:"
    tipo: erro
    bloqueado: true
    atualiza:
      dc: [fora do ar ✘]
```

## Como age nos equipamentos?

- **Controlador de domínio**: [[windows-server]] com a função AD DS. O ideal são **dois DCs**: se um morre, o outro continua. Em escritório pequeno com um DC só, tenha backup do *estado do sistema* ([[backup]]) ou avalie migrar a identidade para o Entra ID ([[microsoft-365]]).
- **DNS das estações**: aponte **só** para os DCs. O DC encaminha o resto para a internet. Colocar 8.8.8.8 como DNS secundário nas estações causa falhas intermitentes de login e de GPO.
- **DHCP fora do servidor**: pode ficar no gateway, entregando o DC como DNS. Assim a rede continua entregando IP mesmo com o servidor desligado.
- **Horário**: o DC principal sincroniza com um servidor NTP externo, e as estações sincronizam com o DC.
- **Nome do domínio**: hoje se recomenda um subdomínio de um domínio registrado (ex.: `ad.empresa.com.br`) em vez de `.local`.
- **Sistema sem suporte**: DC em Windows Server fora do ciclo de vida (como o 2012 R2) não recebe correção de segurança ([[atualizacoes-de-servidor]]) e é achado crítico.

## Na prática

Na estação:

```powershell
$env:LOGONSERVER                         # qual DC autenticou esta sessão
nltest /dsgetdc:empresa.local            # o PC consegue achar um DC?
gpresult /r                              # quais GPOs foram aplicadas no usuário e no computador
gpupdate /force                          # reaplica as GPOs agora
Test-ComputerSecureChannel -Verbose      # a relação de confiança do PC com o domínio está ok?
w32tm /query /status                     # de onde vem o horário e se está sincronizado
```

No servidor (módulo ActiveDirectory):

```powershell
Search-ADAccount -LockedOut | Select-Object Name, SamAccountName       # quem está bloqueado
Unlock-ADAccount -Identity ana.souza
Get-ADUser ana.souza -Properties LastLogonDate, PasswordLastSet, LockedOut
Set-ADAccountPassword ana.souza -Reset -NewPassword (Read-Host -AsSecureString "Nova senha")
Set-ADUser ana.souza -ChangePasswordAtLogon $true
dcdiag /q                                # saúde do DC: mostra só os erros
repadmin /replsummary                    # replicação entre DCs (quando há mais de um)
```

> [!SITUACAO]
> **"A relação de confiança entre esta estação de trabalho e o domínio primário falhou."** A senha da **conta do computador** no AD ficou diferente da que o PC guarda. Causa comum: o PC (ou a VM) foi restaurado de uma imagem ou snapshot antigo.
>
> 1. Entre com uma conta **local** de administrador do PC (ou desconecte o cabo e entre com o usuário que já usava a máquina, que fica em cache).
> 2. Repare o canal, informando um administrador do domínio:
>
> ```powershell
> Test-ComputerSecureChannel -Repair -Credential EMPRESA\admin.ti
> ```
>
> 3. Reinicie. Se não resolver, tire o PC do domínio, reinicie e coloque de volta. O perfil do usuário continua lá.

## Problemas comuns

- **Login lento e GPO que não aplica**: o DNS da estação não é o DC. Confira com `ipconfig /all`.
- **Usuário bloqueado toda hora**: senha antiga salva em algum lugar (celular, unidade mapeada, tarefa agendada). No DC, o evento **4740** mostra de qual computador vieram as tentativas.
- **Relação de confiança falhou**: veja a situação acima.
- **Relógio errado**: o Kerberos recusa o login. `w32tm /resync` na estação e confira o NTP do DC.
- **DC único sem backup**: se ele morrer, o domínio inteiro precisa ser recriado do zero.
