---
id: n4-active-directory-e-m365
titulo: Active Directory e Microsoft 365
tipo: desafio
nivel: 4
ordem: 1
categoria: servidores
resumo: Login que falha, GPO que não aplica, conta bloqueada e arquivo apagado na nuvem. Os chamados de identidade do dia a dia.
relacionados: [active-directory, microsoft-365, iam-e-mfa, dns]
---

```questao
tipo: escolha
pergunta: |
  Ao fazer login, o usuário vê:

  > A relação de confiança entre esta estação de trabalho e o domínio primário falhou.

  Qual comando resolve sem tirar o PC do domínio?
certa: '`Test-ComputerSecureChannel -Repair -Credential EMPRESA\admin.ti`'
erradas:
  - "`gpupdate /force`"
  - "`ipconfig /flushdns`"
  - "`w32tm /resync`"
explicacao: A senha da conta de computador ficou diferente da que o controlador de domínio conhece (é comum depois de restaurar um snapshot ou com PC muito tempo desligado). Logado com um administrador local, o `Test-ComputerSecureChannel -Repair` refaz esse canal seguro. Ver [[active-directory]].
revisar: [active-directory]
```

```questao
tipo: escolha
pergunta: O relógio de um PC está 12 minutos adiantado, e ninguém consegue fazer login no domínio nele. Por quê?
certa: O Kerberos recusa diferença de horário maior que 5 minutos entre o PC e o controlador de domínio
erradas:
  - O DHCP não entrega IP para PC com hora errada
  - O DNS bloqueia o PC
  - A licença do Windows expira
explicacao: Os tíquetes do Kerberos têm hora marcada. Com mais de 5 minutos de diferença, o [[active-directory]] recusa. Confira com `w32tm /query /status` e acerte com `w32tm /resync`; os PCs devem pegar a hora do domínio.
revisar: [active-directory]
```

```questao
tipo: escolha
pergunta: Um técnico colocou o DNS de um PC do domínio como `8.8.8.8`, "para a internet ficar mais rápida". O que acontece?
certa: O PC deixa de achar o controlador de domínio, e login, GPO e unidades mapeadas começam a falhar
erradas:
  - Nada, só a internet fica mais rápida
  - O PC sai do domínio na hora
  - O servidor DHCP para de funcionar
explicacao: O PC acha o controlador de domínio perguntando ao [[dns]] interno, e o `8.8.8.8` não sabe nada do domínio. Em rede com [[active-directory]], os PCs usam **só** o DNS interno, que encaminha para fora o que não for local.
revisar: [active-directory, dns]
```

```questao
tipo: digitar
pergunta: Qual comando força o PC a aplicar agora as GPOs novas?
respostas: [gpupdate /force, gpupdate/force, gpupdate]
explicacao: O `gpupdate /force` reaplica todas as políticas. Para ver quais GPOs foram aplicadas (e quais foram filtradas), use `gpresult /r`. Ver [[active-directory]].
revisar: [active-directory]
```

```questao
tipo: digitar
pergunta: No log de segurança do controlador de domínio, qual ID de evento registra que uma conta foi **bloqueada**?
respostas: [4740]
dica: quatro dígitos
explicacao: O evento **4740** mostra a conta e o computador de onde vieram as tentativas (muitas vezes um celular com a senha antiga). O 4625 é cada tentativa de login que falhou.
revisar: [active-directory]
```

```questao
tipo: escolha
pergunta: Você rodou `dsregcmd /status` num notebook. O que esta parte da saída mostra?
saida: |
  +----------------------------------------------------------------------+
  | Device State                                                         |
  +----------------------------------------------------------------------+

               AzureAdJoined : YES
            EnterpriseJoined : NO
                DomainJoined : NO
certa: O notebook está ingressado no Entra ID (nuvem), e não no AD local
erradas:
  - Está no domínio local e na nuvem ao mesmo tempo
  - Não está em nenhum diretório
  - Está com a licença do Office vencida
explicacao: "`AzureAdJoined: YES` com `DomainJoined: NO` é um PC só na nuvem, gerenciado pelo Entra ID do [[microsoft-365]]. Se os dois estivessem `YES`, seria um ingresso híbrido."
revisar: [microsoft-365]
```

```questao
tipo: escolha
pergunta: Um usuário apagou uma pasta do SharePoint há 20 dias. Onde você recupera?
certa: Na lixeira do site e, se ela já foi esvaziada, na lixeira de segundo estágio
erradas:
  - Não tem como, o SharePoint apaga na hora
  - Só abrindo chamado com a Microsoft
  - No backup do servidor local
explicacao: As lixeiras do SharePoint guardam por 93 dias no total. Depois disso, só com um [[backup]] do Microsoft 365 contratado à parte, porque a Microsoft não faz esse backup por você. Ver [[microsoft-365]].
revisar: [microsoft-365, backup]
```
