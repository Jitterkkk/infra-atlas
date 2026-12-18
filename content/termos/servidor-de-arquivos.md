---
id: servidor-de-arquivos
titulo: Servidor de arquivos (pastas compartilhadas e permissões)
tipo: termo
categoria: servidores
nivel: intermediario
resumo: O servidor que guarda as pastas da empresa e controla quem abre o quê. Duas camadas de permissão (compartilhamento e NTFS) e o protocolo SMB na porta 445.
sinonimos: [file server, servidor de arquivos, pasta compartilhada, compartilhamento, share, SMB, CIFS, porta 445, permissão NTFS, permissão de compartilhamento, acesso negado, caminho UNC, mapear unidade, unidade de rede, net use, icacls, versões anteriores, shadow copy, VSS, arquivo em uso, Get-SmbOpenFile, ABE, NAS]
tags: [servidores, windows, permissoes]
relacionados: [servidor, windows-server, active-directory, criar-pasta-compartilhada, ransomware, backup, tcp-udp-portas]
---

## O que é?

O **servidor de arquivos** guarda as pastas que a empresa usa em conjunto (Financeiro, RH, Comercial) e decide **quem pode abrir, mudar ou apagar** cada uma. Os PCs acessam pela rede usando o protocolo **SMB**, na porta **445** ([[tcp-udp-portas]]).

O endereço de uma pasta compartilhada é o **caminho UNC**:

```anatomia
titulo: Desmontando um caminho de rede (UNC)
linhas:
  - Caminho: '[srv:\\SRV-ARQ01]\[share:Financeiro$]\[pasta:2026\Notas fiscais]'
  - Mapeado: '[letra:F:]\[pasta:2026\Notas fiscais]'
grupos:
  srv: Servidor | Duas barras e o nome (ou o IP) do servidor. O PC pergunta ao [[dns]] o IP desse nome.
  share: Compartilhamento | O nome com que a pasta foi compartilhada. O `$` no fim **esconde** o compartilhamento da lista, mas quem souber o nome e tiver permissão entra.
  pasta: Subpastas | Pastas comuns dentro do compartilhamento. Aqui vale a permissão **NTFS** de cada uma.
  letra: 'Unidade mapeada | Um atalho: a letra F: aponta para o caminho inteiro. Criada por GPO, por script ou com `net use`.'
rodape: 'No Explorador, digite o caminho na barra de endereço, começando com duas barras invertidas. No Linux e no Mac o mesmo endereço vira `smb://SRV-ARQ01/Financeiro$`.'
```

> [!ANALOGIA]
> O servidor de arquivos é um **prédio de escritórios com duas portarias**. A **portaria do térreo** (a permissão de **compartilhamento**) decide quem entra no prédio. A **fechadura de cada sala** (a permissão **NTFS**) decide quem entra em cada sala e o que pode fazer lá dentro. Para chegar numa sala, você precisa passar **pelas duas**, e vale sempre a **mais restritiva**: liberado no térreo mas sem a chave da sala, você não entra.

| Camada | Onde se configura | Vale para | Níveis |
|---|---|---|---|
| **Compartilhamento** | Propriedades → Compartilhamento → Permissões | Só acesso **pela rede** | Leitura, Alteração, Controle total |
| **NTFS** (Segurança) | Propriedades → **Segurança** | Rede **e** quem está logado no servidor | Leitura, Gravação, **Modificar**, Controle total, e outras |

**O jeito certo de fazer** (e o mais fácil de manter):

1. No compartilhamento, deixe **largo**: "Usuários autenticados" com **Alteração** (ou Controle total).
2. Controle **tudo pelo NTFS**, sempre por **grupo do [[active-directory]]** (ex.: `GG-Financeiro` com **Modificar**), nunca usuário por usuário.
3. Para dar ou tirar acesso de alguém, mexa só no **grupo**, nunca na pasta.

## Como funciona?

```cena
titulo: Abrindo a pasta do financeiro
equipamentos:
  - id: pc
    tipo: pc
    nome: PC da Ana
    linhas: [192.168.1.20, usuária ana.souza]
    pos: [0, 0.5]
  - id: sw
    tipo: switch
    nome: Switch
    pos: [1, 0.5]
  - id: dc
    tipo: servidor
    nome: SRV-AD01
    linhas: [192.168.1.10, AD e DNS]
    pos: [2.5, 0]
  - id: arq
    tipo: servidor
    nome: SRV-ARQ01
    linhas: [192.168.1.12, arquivos]
    pos: [2.5, 1]
cabos: [pc - sw, sw - dc, sw - arq]
tabelas:
  - id: perm
    titulo: Permissões de Financeiro$
    colunas: [Camada, Quem, Pode]
passos:
  - texto: "A Ana digita o caminho da pasta. Primeiro o PC pergunta ao [[dns]]: qual o IP do SRV-ARQ01?"
    envia: pc > sw > dc
    rotulo: Quem é SRV-ARQ01?
    campos:
      Pergunta: SRV-ARQ01.empresa.local
  - texto: O DNS responde com o IP. Junto, o PC já tem o **ticket** do AD que diz quem é a Ana e **de quais grupos ela é**, montado na hora do login.
    envia: dc > sw > pc
    rotulo: 192.168.1.12
    tipo: resposta
  - texto: "O PC abre conexão **SMB, porta 445** com o servidor de arquivos, apresentando o ticket."
    envia: pc > sw > arq
    rotulo: SMB 445
    campos:
      Porta destino: 445 (SMB)
      Usuária: ana.souza
      Grupos: Domain Users, GG-Comercial
    tabelas:
      perm:
        - [Compartilhamento, Usuários autenticados, Alteração]
        - [NTFS, GG-Financeiro, Modificar]
  - texto: "O servidor confere: **portaria do térreo** ok (ela é usuária autenticada). **Fechadura da sala**: só `GG-Financeiro`, e ela não está nesse grupo. Resultado: **acesso negado**."
    envia: arq > sw > pc
    rotulo: Acesso negado
    tipo: erro
  - texto: "O suporte coloca a Ana no grupo `GG-Financeiro` no AD. Ela tenta de novo e **continua negado**: o ticket dela ainda é o antigo, montado no login, sem o grupo novo."
    envia: pc > sw > arq
    rotulo: SMB 445
    tipo: erro
    bloqueado: true
    campos:
      Grupos: Domain Users, GG-Comercial
  - texto: "A Ana faz **logoff e logon**. O ticket novo já traz `GG-Financeiro`, e a pasta abre."
    envia: pc > sw > arq
    rotulo: SMB 445
    tipo: resposta
    campos:
      Grupos: Domain Users, GG-Comercial, GG-Financeiro
    muda: [Grupos]
```

## Como age nos equipamentos?

- **No [[firewall]]**: a porta **445** só pode ser aberta dentro da rede. **Nunca** na internet. SMB exposto foi como o WannaCry se espalhou.
- **SMBv1 desligado**: versão antiga e insegura. `Get-SmbServerConfiguration | Select EnableSMB1Protocol` deve dar `False`.
- **No [[active-directory]]**: os grupos de acesso (`GG-Financeiro`) e a GPO que mapeia as unidades para cada setor.
- **No [[backup]]**: as pastas compartilhadas são o alvo nº 1 de [[ransomware]]. Backup com cópia fora do alcance da rede, e **Versões Anteriores** (cópias de sombra) para restaurar rápido um arquivo apagado.
- **NAS** (Synology, QNAP) faz o mesmo papel em empresa pequena: também usa SMB e permissões, e também precisa entrar no domínio e no backup.

## Na prática

```powershell
# Compartilhamentos do servidor e permissões de compartilhamento
Get-SmbShare
Get-SmbShareAccess -Name 'Financeiro$'

# Permissões NTFS de uma pasta
icacls 'D:\Dados\Financeiro'

# Quem está com qual arquivo aberto (resolve o "arquivo em uso por outro usuário")
Get-SmbOpenFile | Where-Object Path -like '*Planilha de custos*' | Select-Object ClientUserName, ClientComputerName, Path
Close-SmbOpenFile -FileId <id> -Force      # só depois de falar com quem está usando

# Do lado do PC: o que está mapeado e mapear na mão
net use
net use F: '\\SRV-ARQ01\Financeiro$' /persistent:yes

# Grupos com que o usuário está logado agora (se o grupo novo não aparece, falta logoff)
whoami /groups | findstr GG-
```

> [!SITUACAO]
> **"Não consigo abrir a pasta do financeiro: acesso negado."**
>
> 1. **É só ela ou todos?** Todos → problema no servidor (serviço, disco, permissão mudada). Só ela → permissão.
> 2. **Ela deveria ter acesso?** Confirme com o gestor da pasta. Acesso a pasta de financeiro é decisão do dono da informação, não do suporte.
> 3. **Que grupo libera?** `icacls 'D:\Dados\Financeiro'` no servidor mostra, por exemplo, `EMPRESA\GG-Financeiro:(OI)(CI)(M)`.
> 4. **Ela está no grupo?** No AD, ou no PC dela: `whoami /groups | findstr GG-`. Se não está, coloque (com a aprovação).
> 5. **Logoff e logon** para o ticket trazer o grupo novo. Sem isso, continua negado.
>
> Se ela está no grupo, já fez logon de novo e mesmo assim é negado, confira se alguém deu permissão **direto para usuários** numa subpasta ou se há uma permissão **Negar**.


O mesmo caminho, em forma de perguntas:

```fluxo
titulo: '"Acesso negado" na pasta compartilhada'
nos:
  todos:
    pergunta: É só essa pessoa ou ninguém consegue abrir?
    icone: pessoa
    opcoes:
      - Ninguém consegue -> servidor
      - Só ela (os colegas abrem) -> deveria
  servidor:
    fim: 'O problema é no **servidor**: o serviço *Servidor* (LanmanServer), o disco, ou alguém mudou a permissão da pasta. Teste `Test-NetConnection SRV-ARQ01 -Port 445` e veja [[servicos-do-sistema]].'
    tipo: alerta
    icone: servidor
  deveria:
    pergunta: O gestor da pasta confirmou que ela deve ter acesso?
    opcoes:
      - Ainda não -> gestor
      - Sim, aprovado -> grupo
  gestor:
    fim: '**Peça a aprovação antes.** Quem decide acesso à pasta do financeiro é o dono da informação, não o suporte.'
    tipo: info
    icone: pessoa
  grupo:
    pergunta: 'Ela está no grupo que libera a pasta? (`whoami /groups | findstr GG-` no PC dela)'
    opcoes:
      - Não está -> colocar
      - Está no grupo -> logoff
  colocar:
    pergunta: Coloque no grupo pelo AD. Ela já fez logoff e logon depois disso?
    opcoes:
      - Ainda não -> sair
      - Já fez -> negar
  logoff:
    pergunta: E desde que entrou no grupo, ela já fez logoff e logon?
    opcoes:
      - Ainda não -> sair
      - Já fez -> negar
  sair:
    fim: '**Logoff e logon.** O grupo novo só entra no "crachá" (o ticket Kerberos) no próximo logon. Depois disso, o acesso funciona.'
    tipo: ok
    icone: pc
  negar:
    fim: 'Procure uma permissão **Negar** ou uma permissão dada **direto ao usuário** numa subpasta: `icacls` na pasta e nas subpastas. Negar vence qualquer permissão de grupo.'
    tipo: alerta
    icone: servidor
```

## Problemas comuns

- **Permissão por usuário, pasta por pasta**: vira um labirinto que ninguém entende. Migre para grupos.
- **"Todos: Controle total" no NTFS**: qualquer usuário (e qualquer [[ransomware]] no PC de qualquer usuário) apaga tudo.
- **Arquivo em uso por outro usuário**: `Get-SmbOpenFile` ou `fsmgmt.msc` → Arquivos Abertos mostram quem está com ele aberto.
- **Pasta some para todos de repente**: disco cheio, serviço "Servidor" (LanmanServer) parado ou o servidor mudou de IP sem atualizar o DNS.
- **Lento para abrir pastas grandes**: antivírus escaneando cada acesso, disco lento ([[desempenho-de-servidor]]) ou link fraco entre filial e matriz.
