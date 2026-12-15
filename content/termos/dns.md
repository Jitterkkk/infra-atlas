---
id: dns
titulo: DNS
tipo: termo
categoria: redes
nivel: basico
resumo: 'A "agenda" da internet: traduz nomes (google.com) em IPs. Quando "a internet caiu" mas o ping em IP funciona, é DNS.'
sinonimos: [Domain Name System, resolução de nomes, nslookup, dig, registro A, registro MX, servidor DNS]
tags: [servicos-de-rede, camada-7]
relacionados: [endereco-ip, dhcp, tcp-udp-portas, comandos-de-rede]
---

## O que é?

O **DNS (Domain Name System)** traduz nomes em [[endereco-ip]]. Você digita `portal.cliente.com.br` e o DNS responde `200.150.10.20`.

Principais tipos de registro:

| Tipo | Para que serve | Exemplo |
|---|---|---|
| A | Nome → IPv4 | `portal → 200.150.10.20` |
| AAAA | Nome → IPv6 | `portal → 2804:...` |
| CNAME | Apelido para outro nome | `www → portal.cliente.com.br` |
| MX | Servidor de e-mail do domínio | `cliente.com.br → mx.provedor.com` |
| TXT | Texto livre (SPF, verificação de domínio) | `v=spf1 include:...` |
| PTR | IP → nome (DNS reverso) | `20.10.150.200 → portal...` |
| NS | Quem responde pelo domínio | `ns1.provedor.com` |
| SRV | Localização de serviços | Usado pelo Active Directory |

Cada registro tem um **TTL**: quantos segundos ele pode ficar em cache.

```anatomia
titulo: Desmontando um nome de domínio
linhas:
  - Nome completo: "[host:www].[dom:example].[tld:com][raiz:.]"
  - De empresa: "[host:intranet].[dom:empresa].[tld:com.br]"
grupos:
  host: Host | O nome do serviço ou da máquina dentro do domínio (www, mail, vpn, intranet).
  dom: Domínio | O nome registrado pela empresa. Quem administra o DNS dele cria os registros.
  tld: 'TLD | O final: .com, .br, .com.br, .net. No Brasil, o .br é do Registro.br.'
  raiz: Raiz | Um ponto final quase sempre invisível. A resolução começa por ele, da direita para a esquerda.
```

> [!ANALOGIA]
> O DNS é a **agenda do celular**. Você procura "Pizzaria" e o celular disca o número. Se a pizzaria muda de número e a sua agenda está desatualizada (o **cache**), você continua ligando para o número antigo até alguém atualizar a agenda.

## Como funciona?

Quando a máquina precisa resolver um nome:

1. Olha o **arquivo hosts** e o **cache local**.
2. Pergunta ao **servidor DNS configurado** (que veio do [[dhcp]]).
3. Se ele não sabe, faz a busca recursiva: servidores **raiz** → servidores do **TLD** (`.br`) → servidor **autoritativo** do domínio.
4. A resposta volta e fica em cache pelo tempo do TTL.

Usa a porta 53, em UDP na maioria das consultas e TCP para respostas grandes ([[tcp-udp-portas]]).

```cena
titulo: Do nome ao IP, e só depois o site
equipamentos:
  - id: pc
    tipo: pc
    nome: PC
    linhas: [DNS 8.8.8.8]
    pos: [0, 0]
  - id: rt
    tipo: roteador
    nome: Roteador
    pos: [1, 0]
  - id: dns
    tipo: servidor
    nome: Servidor DNS
    linhas: [8.8.8.8]
    pos: [2, 0]
  - id: site
    tipo: servidor
    nome: Portal da empresa
    linhas: [198.51.100.80]
    pos: [2, 1]
cabos: [pc - rt, rt - dns, rt - site]
tabelas:
  - id: cache
    titulo: Cache DNS do PC (ipconfig /displaydns)
    colunas: [Nome, IP, Validade]
passos:
  - texto: O usuário digita **portal.empresa.com.br**. O PC não sabe o IP. Primeiro ele olha o próprio cache, que está vazio.
    destaque: [pc]
  - texto: Ele pergunta ao servidor DNS configurado na placa de rede. A consulta é pequena e vai na **porta 53 UDP**.
    envia: pc > rt > dns
    rotulo: Qual o IP?
    campos:
      Consulta: portal.empresa.com.br
      Tipo: A (endereço IPv4)
      Porta destino: 53/UDP
  - texto: O servidor DNS descobre a resposta (se precisar, pergunta para a raiz, para o .br e para o DNS da empresa) e devolve o IP com um **TTL**, o tempo que a resposta pode ficar guardada.
    envia: dns > rt > pc
    rotulo: 198.51.100.80
    tipo: resposta
    campos:
      Nome: portal.empresa.com.br
      Resposta: 198.51.100.80
      TTL: 3600 s (1 hora)
    tabelas:
      cache:
        - [portal.empresa.com.br, 198.51.100.80, 1 h]
  - texto: Só agora o navegador conecta no site, **pelo IP**. O DNS não carrega a página, ele só diz o endereço.
    envia: pc > rt > site
    rotulo: HTTPS :443
    campos:
      IP destino: 198.51.100.80
      Porta destino: 443/TCP
  - texto: "Se o portal mudar de IP, quem tem o valor antigo no cache continua indo no lugar errado até o TTL vencer. É por isso que `ipconfig /flushdns` resolve tanto problema \"só na minha máquina\"."
    destaque: [pc]
```

## Como age nos equipamentos?

- **[[roteador]] como cache DNS**: o MikroTik pode responder DNS para a LAN (`allow-remote-requests=yes`). Cuidado: se a porta 53 ficar aberta para a internet, ele vira um *open resolver* usado em ataques. Bloqueie no [[firewall]].
- **Active Directory**: máquinas do domínio **precisam** usar o DNS dos controladores de domínio, não `8.8.8.8`. Senão não acham o domínio.
- **DNS públicos** conhecidos: `1.1.1.1` (Cloudflare), `8.8.8.8` (Google), `9.9.9.9` (Quad9).
- **Nuvem**: Route 53 (AWS), Azure DNS e zonas privadas dentro da [[vpc]].

## Na prática

```powershell
nslookup portal.cliente.com.br
nslookup portal.cliente.com.br 8.8.8.8     # pergunta a um servidor específico
Resolve-DnsName cliente.com.br -Type MX
ipconfig /displaydns                        # cache local
ipconfig /flushdns                          # limpa o cache
```

```bash
dig portal.cliente.com.br +short
dig @1.1.1.1 portal.cliente.com.br
dig -x 200.150.10.20                        # DNS reverso
```

```routeros
/ip dns set servers=1.1.1.1,8.8.8.8 allow-remote-requests=yes
/ip dns cache flush
```

Arquivo hosts (força um nome para um IP, útil para testes):

- Windows: `C:\Windows\System32\drivers\etc\hosts`
- Linux: `/etc/hosts`

> [!DICA]
> Teste rápido: `ping 8.8.8.8` funciona e `ping google.com` não? É DNS. Compare `nslookup google.com` com e sem `8.8.8.8` no final para saber se o problema é o seu servidor DNS.

> [!SITUACAO]
> **"Migramos o sistema para a nuvem e metade dos usuários ainda cai no servidor antigo."** O registro DNS foi trocado para o IP novo, mas tinha **TTL de 1 dia**: quem consultou antes da troca continua com o IP velho no cache.
>
> - Na máquina do usuário: `ipconfig /flushdns` e teste de novo.
> - Confira o que o DNS está respondendo agora: `nslookup portal.empresa.com.br 8.8.8.8`.
> - Se tem DNS interno (AD), limpe o cache dele também: `Clear-DnsServerCache`.
> - Da próxima vez: **baixe o TTL** para 5 minutos um dia antes da migração.

## Problemas comuns

- **Mudou um registro e "não pegou"**: o TTL antigo ainda está em cache pelo caminho. Espere o TTL ou limpe o cache local.
- **PC não entra no domínio**: está usando DNS público em vez do DNS do AD.
- **E-mail rejeitado como spam**: falta o PTR (reverso) do IP do servidor de e-mail, ou SPF errado no TXT.
- **Nome interno não resolve na [[vpn]]**: a VPN não está entregando o DNS interno (split DNS).
