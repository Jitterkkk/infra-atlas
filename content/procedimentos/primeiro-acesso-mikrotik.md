---
id: primeiro-acesso-mikrotik
titulo: Acessar um MikroTik (Winbox, SSH, pelo MAC)
tipo: procedimento
categoria: equipamentos
nivel: basico
resumo: Como entrar num roteador MikroTik, novo ou em produção, sem se trancar para fora.
sinonimos: [acessar mikrotik, winbox, entrar no roteador, acesso mikrotik]
tags: [mikrotik, acesso]
relacionados: [mikrotik-routeros, roteador, backup-configuracao-roteador, configuracao-basica-roteador]
---

## Quando usar

- Primeiro contato com um MikroTik (novo, de fábrica).
- Acessar um MikroTik de cliente em produção para consultar ou alterar algo.
- Recuperar acesso quando o IP não responde.

## Antes de começar

- Baixe o **Winbox** no site oficial da MikroTik (mikrotik.com → Software). Não use versões de sites de terceiros.
- Tenha em mãos (no **cofre de senhas**, nunca nesta base): IP de gerência, usuário e senha.
- Equipamento de cliente: confirme se precisa de [[vpn]] antes. Veja a página do cliente.
- Vai alterar algo? Planeje o [[backup-configuracao-roteador]] **antes**.

## Passo a passo

### Equipamento novo (de fábrica)

1. Ligue seu notebook numa porta LAN (geralmente `ether2` em diante; a `ether1` costuma ser WAN).
2. Abra o Winbox → aba **Neighbors**. O equipamento aparece com MAC e IP (`192.168.88.1`).
3. Clique no **MAC** (funciona mesmo se o IP do seu notebook estiver em outra faixa).
4. Usuário `admin`. Senha: em branco nos modelos antigos; nos mais novos, a senha está na **etiqueta** do equipamento.
5. O RouterOS vai pedir para trocar a senha. Troque e guarde no cofre.

### Equipamento em produção

1. Conecte a [[vpn]] do cliente, se necessário.
2. Teste a porta antes: `Test-NetConnection <ip> -Port 8291`.
3. Winbox → **Connect To:** `<ip>` → usuário e senha do cofre → **Connect**.
4. Primeira coisa ao entrar: `/system resource print` e `/system identity print` para confirmar **que está no equipamento certo**.
5. Vai mexer em IP, bridge, VLAN, firewall ou rotas? **Ative o Safe Mode** (botão no canto superior esquerdo do Winbox, ou `Ctrl+X` no terminal).

### Pelo terminal ([[ssh]])

```bash
ssh admin@192.168.88.1
```

```routeros
/system identity print
/system resource print
```

## Checklist

- [ ] Confirmei o nome (identity) e o modelo: estou no equipamento certo
- [ ] Fiz backup antes de qualquer alteração
- [ ] Safe Mode ligado durante a alteração
- [ ] Testei o acesso de novo depois da mudança
- [ ] Desliguei o Safe Mode (para as mudanças ficarem)
- [ ] Registrei o que foi feito no chamado

## Se der errado

- **Winbox não encontra o equipamento em Neighbors**: o protocolo de descoberta pode estar desativado, ou você está em outra [[vlan]]. Tente pelo IP.
- **Conecta pelo MAC mas não pelo IP**: IP errado na interface, ou regra de [[firewall]] na chain `input`.
- **"Wrong username or password"**: confira o cofre; pode haver usuário específico para o suporte.
- **Perdeu o acesso no meio de uma mudança**: se o Safe Mode estava ligado, espere alguns segundos e reconecte: a mudança foi desfeita.
- **Nada funciona**: reset físico (botão) ou Netinstall. Só com autorização, porque apaga tudo.
