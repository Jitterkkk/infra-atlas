---
id: acessar-zabbix-de-cliente
titulo: Acessar o Zabbix de um cliente
tipo: procedimento
categoria: monitoramento
nivel: basico
resumo: O caminho para chegar no monitoramento de um cliente, achar os hosts dele e ver o que está acontecendo.
sinonimos: [zabbix cliente, abrir zabbix, monitoramento do cliente, ver alertas do cliente]
tags: [zabbix, clientes, acesso]
relacionados: [zabbix, zabbix-proxy, vpn, tratar-alerta-zabbix, zabbix-itens-e-triggers]
---

## Quando usar

- O cliente ligou reclamando de algo e você quer ver o monitoramento.
- Chegou um alerta e você precisa investigar.
- Rotina de verificação dos clientes.

## Antes de começar

Abra a **página do cliente** (as páginas de clientes ficam em `content/_local/clientes/`, só na sua máquina) ou a documentação interna. Ela deve dizer:

| O que saber | Exemplo |
|---|---|
| Onde o cliente é monitorado | Zabbix central da empresa (host group do cliente) **ou** Zabbix próprio do cliente |
| URL do Zabbix | `https://zabbix.<dominio>` |
| Precisa de [[vpn]]? Qual? | FortiClient / WireGuard / nenhuma |
| Nome do host group | `Clientes/<Nome do cliente>` |
| Proxy do cliente | `proxy-<cliente>` ([[zabbix-proxy]]) |

Usuário e senha: **cofre de senhas**.

## Passo a passo

1. **Conecte a VPN**, se o Zabbix (ou o ambiente) do cliente exigir.
   - Teste: `Test-NetConnection <host-do-zabbix> -Port 443`.
2. **Abra a URL do Zabbix** no navegador e faça login (com MFA, se houver).
3. **Vá em Monitoring → Problems.**
   - Em *Host groups*, escolha o grupo do cliente.
   - Marque *Show: Recent problems* (ou *Problems* para só os abertos).
   - Ordene por **Severity** e olhe a coluna **Duration**: há quanto tempo está acontecendo.
4. **Entenda o problema**: clique no nome do problema para ver a trigger, o valor e o histórico. Veja [[zabbix-itens-e-triggers]].
5. **Veja os dados do host**: **Monitoring → Latest data** → filtre pelo host → abra os gráficos de CPU, tráfego, ping.
6. **Mapa/dashboard do cliente** (se existir): **Monitoring → Maps** ou **Dashboards**. Mostra rapidamente o que está fora.
7. **Ação**: siga [[tratar-alerta-zabbix]] para reconhecer (*acknowledge*), investigar e registrar.

> [!DICA]
> Favorite nesta base a página do cliente e salve o filtro do host group no Zabbix (botão *Save as* nos filtros). No dia a dia, isso economiza muitos cliques.

## Checklist

- [ ] VPN conectada (se necessária)
- [ ] Logado no Zabbix certo
- [ ] Filtrado pelo host group do cliente
- [ ] Problemas abertos revisados por severidade e duração
- [ ] Proxy do cliente com *Last seen* normal (Administration → Proxies)
- [ ] Problemas tratados foram reconhecidos (ack) com comentário

## Se der errado

- **URL não abre**: VPN conectada? Teste a porta 443. O nome resolve ([[dns]])? Se o Zabbix for interno ao cliente, a VPN precisa entregar a rota e o DNS dele.
- **Login falha**: confira no cofre; pode ser usuário LDAP/SSO do cliente.
- **Todos os hosts do cliente sem dados / cinza**: o [[zabbix-proxy]] do cliente está fora. Veja **Administration → Proxies**.
- **Um host específico sem dados**: veja disponibilidade (ícones ZBX/SNMP em **Monitoring → Hosts**) e siga [[zabbix]] → Problemas comuns.
