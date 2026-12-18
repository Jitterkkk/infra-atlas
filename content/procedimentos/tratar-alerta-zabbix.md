---
id: tratar-alerta-zabbix
titulo: Tratar um alerta do Zabbix
tipo: procedimento
categoria: monitoramento
nivel: basico
resumo: 'Do alerta à solução: reconhecer, entender, investigar, resolver ou escalar, e deixar registrado.'
sinonimos: [atender alerta, ack zabbix, acknowledge, reconhecer problema, incidente]
tags: [zabbix, incidente, noc]
relacionados: [zabbix, zabbix-itens-e-triggers, acessar-zabbix-de-cliente, diagnostico-sem-internet, ping-icmp, servidor-fora-do-ar, servidor-lento, disco-cheio-servidor, servicos-do-sistema]
---

## Quando usar

Sempre que um problema aparecer no [[zabbix]] (no painel, por e-mail, Telegram ou Teams).

## Antes de começar

- Acesse o Zabbix do cliente: [[acessar-zabbix-de-cliente]].
- Tenha à mão o canal de abertura de chamado da empresa e os contatos do cliente.

## Passo a passo

1. **Reconheça (ack) o problema** para o time saber que alguém está olhando.
   - Em **Monitoring → Problems**, clique em **Update** (ou na coluna *Ack*).
   - Marque **Acknowledge** e escreva: `Verificando – <seu nome>`.
2. **Entenda o que disparou**
   - Qual host? Qual trigger? Qual severidade? Desde quando (*Duration*)?
   - Abra o histórico do item: o valor subiu de repente ou foi crescendo?
   - Outros problemas no mesmo cliente **ao mesmo tempo**? Muitos hosts juntos = causa comum (link, switch, energia, [[zabbix-proxy]]).
3. **Confirme que é real** (não é falso positivo)
   - Ping/porta a partir do proxy ou da VPN: [[ping-icmp]], `Test-NetConnection`.
   - Dados chegando em **Latest data**?
4. **Investigue a causa** conforme o tipo:

| Tipo de alerta | Primeiro passo |
|---|---|
| Host/link sem ping | [[diagnostico-sem-internet]]; ver se é só esse host ou o cliente todo. Servidor sozinho: [[servidor-fora-do-ar]] |
| Interface down | Porta do [[switch]]/[[roteador]]: cabo, equipamento do outro lado desligado |
| CPU/memória alta | [[servidor-lento]]: processos no servidor (Gerenciador de Tarefas, `top`) |
| Disco cheio | [[disco-cheio-servidor]]: o que cresceu (logs, backups, temporários) |
| Serviço parado | [[servicos-do-sistema]]: logs do serviço e reinício controlado |
| Agente indisponível | Serviço do agent, [[firewall]] (10050), proxy |

5. **Resolva ou escale**
   - Pode resolver? Resolva e acompanhe até o problema **fechar sozinho** no Zabbix (status *Resolved*).
   - Não pode? Escale para o nível/time certo ou para o cliente, com o que você já descobriu.
6. **Registre**
   - No Zabbix: novo *Update* com o que foi feito.
   - No chamado: causa, ação, horário.
   - Aprendeu algo novo? **Documente aqui na base** (novo termo, procedimento ou anotação na página do cliente).

> [!ATENCAO]
> Não feche manualmente ("Close problem") algo que não foi resolvido só para limpar a tela. Se for ruído recorrente, ajuste a trigger (macro, histerese, dependência) com quem administra o Zabbix.

## Checklist

- [ ] Problema reconhecido (ack) com meu nome
- [ ] Verifiquei se é isolado ou se afeta vários hosts
- [ ] Confirmei que é real
- [ ] Causa identificada (ou escalado com as evidências)
- [ ] Problema resolvido no Zabbix
- [ ] Chamado registrado
- [ ] Conhecimento novo documentado na base

## Se der errado

- **Não consigo dar ack**: seu usuário só tem leitura naquele host group. Peça permissão.
- **Alerta volta toda hora**: provavelmente trigger mal calibrada. Veja [[zabbix-itens-e-triggers]].
- **Muitos alertas de uma vez**: comece pelo equipamento "mais acima" na topologia (link, firewall, core switch, proxy).
