---
id: criar-pasta-compartilhada
titulo: Criar uma pasta compartilhada com permissões
tipo: procedimento
categoria: servidores
nivel: intermediario
resumo: Criar a pasta de um setor no servidor de arquivos do jeito certo, com acesso controlado por grupo do AD, e mapear para os usuários.
sinonimos: [nova pasta compartilhada, compartilhar pasta, criar compartilhamento, New-SmbShare, icacls, permissão de pasta, dar acesso a pasta, tirar acesso de pasta, mapear unidade por GPO]
tags: [windows, servidores, permissoes, active-directory]
relacionados: [servidor-de-arquivos, active-directory, windows-server, backup]
---

## Quando usar

- Um setor novo precisa de uma pasta própria no [[servidor-de-arquivos]].
- Arrumar uma pasta que foi criada "de qualquer jeito" (permissão por usuário, "Todos" com controle total).

Para **dar ou tirar acesso** de alguém numa pasta que já existe e foi feita assim, não mexa na pasta: só coloque ou tire a pessoa do **grupo** (passo 1) e peça logoff e logon.

## Antes de começar

- **Quem é o dono da informação** (ex.: o gestor do financeiro) e a aprovação dele de **quem** pode **ler** e quem pode **alterar**.
- Acesso de administrador no servidor de arquivos e permissão para criar grupos no [[active-directory]].
- O padrão de nomes do cliente para grupos e pastas. Aqui: grupo `GG-Financeiro` (alterar) e `GG-Financeiro-Leitura` (só ler); pasta `D:\Dados\Financeiro`.

## Passo a passo

1. **Crie os grupos no AD** e coloque os usuários neles (com a aprovação):
   ```powershell
   New-ADGroup -Name "GG-Financeiro" -GroupScope Global -Path "OU=Grupos,DC=empresa,DC=local" -Description "Alterar a pasta Financeiro"
   New-ADGroup -Name "GG-Financeiro-Leitura" -GroupScope Global -Path "OU=Grupos,DC=empresa,DC=local" -Description "Ler a pasta Financeiro"
   Add-ADGroupMember -Identity "GG-Financeiro" -Members ana.souza, carlos.lima
   ```
2. **Crie a pasta** no disco de dados (nunca no C:):
   ```powershell
   New-Item -ItemType Directory -Path 'D:\Dados\Financeiro'
   ```
3. **Permissões NTFS** (é aqui que se controla o acesso de verdade):
   ```powershell
   # Para de herdar da pasta de cima, copiando o que já existia
   icacls 'D:\Dados\Financeiro' /inheritance:d
   # Tira o acesso genérico dos usuários do servidor (S-1-5-32-545 = grupo local Usuários/Users)
   icacls 'D:\Dados\Financeiro' /remove:g '*S-1-5-32-545'
   # Dá acesso aos grupos: M = modificar, RX = ler e executar; (OI)(CI) = vale para subpastas e arquivos
   icacls 'D:\Dados\Financeiro' /grant "EMPRESA\GG-Financeiro:(OI)(CI)M"
   icacls 'D:\Dados\Financeiro' /grant "EMPRESA\GG-Financeiro-Leitura:(OI)(CI)RX"
   # Confere
   icacls 'D:\Dados\Financeiro'
   ```
   Devem sobrar só: SYSTEM e Administradores (controle total), os dois grupos e, se o cliente usar, o grupo da TI.
4. **Compartilhe** com permissão de compartilhamento larga (o controle já está no NTFS):
   ```powershell
   New-SmbShare -Name 'Financeiro$' -Path 'D:\Dados\Financeiro' -ChangeAccess "EMPRESA\GG-Financeiro","EMPRESA\GG-Financeiro-Leitura" -FolderEnumerationMode AccessBased
   Get-SmbShareAccess -Name 'Financeiro$'
   ```
   O `$` esconde o compartilhamento da lista do servidor. O `AccessBased` faz cada pessoa ver **só as pastas que pode abrir**.
5. **Mapeie para os usuários** por GPO: Configuração do Usuário → Preferências → Configurações do Windows → **Mapeamentos de Unidade**, letra `F:`, caminho `\\SRV-ARQ01\Financeiro$`, com **Direcionamento no nível do item** para o grupo `GG-Financeiro` e `GG-Financeiro-Leitura`.
6. **Teste com um usuário de cada grupo** (ou peça a eles): quem é do grupo de alterar cria e apaga um arquivo de teste; quem é do de leitura só abre; quem não é de nenhum recebe acesso negado.
7. **Backup**: confirme que `D:\Dados` está no [[backup]] e que as **Versões Anteriores** (cópias de sombra) estão ligadas no disco D:.
8. **Documente**: pasta, compartilhamento, grupos, dono da informação e data da aprovação.

> [!ATENCAO]
> Em Windows em português, os grupos locais têm nome traduzido ("Usuários", "Administradores", "Usuários autenticados"). Por isso o passo 3 usa o **SID** do grupo (`*S-1-5-32-545`), que é o mesmo em qualquer idioma. Outros úteis: `*S-1-5-11` (Usuários autenticados) e `*S-1-5-32-544` (Administradores).

## Checklist

- [ ] Dono da informação aprovou quem lê e quem altera
- [ ] Grupos criados no AD, com os usuários certos
- [ ] Pasta criada no disco de dados
- [ ] NTFS: herança cortada, só SYSTEM, Administradores e os grupos
- [ ] Compartilhamento criado com enumeração baseada em acesso
- [ ] Unidade mapeada por GPO para os grupos
- [ ] Testado com usuário de cada grupo e com quem não é de nenhum
- [ ] No backup, com versões anteriores ligadas
- [ ] Documentado

## Se der errado

- **Usuário do grupo recebe acesso negado**: falta logoff e logon (o ticket ainda é o antigo). Confira com `whoami /groups` no PC dele.
- **Quem não deveria consegue abrir**: sobrou permissão herdada ("Usuários", "Todos" ou "Usuários autenticados" no NTFS). Rode `icacls` e remova.
- **A unidade não aparece**: a GPO não aplicou. No PC, `gpupdate /force` e `gpresult /r` para ver se ela está na lista.
- **"Você precisa de permissão para executar esta ação" ao apagar**: o grupo tem leitura (RX), não modificar (M).
- **Ninguém do setor consegue criar arquivo**: permissão de compartilhamento só de leitura. `Get-SmbShareAccess` mostra; ajuste com `Grant-SmbShareAccess`.
