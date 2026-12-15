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

## Como funciona?

Quando a máquina precisa resolver um nome:

1. Olha o **arquivo hosts** e o **cache local**.
2. Pergunta ao **servidor DNS configurado** (que veio do [[dhcp]]).
3. Se ele não sabe, faz a busca recursiva: servidores **raiz** → servidores do **TLD** (`.br`) → servidor **autoritativo** do domínio.
4. A resposta volta e fica em cache pelo tempo do TTL.

Usa a porta 53, em UDP na maioria das consultas e TCP para respostas grandes ([[tcp-udp-portas]]).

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

## Problemas comuns

- **Mudou um registro e "não pegou"**: o TTL antigo ainda está em cache pelo caminho. Espere o TTL ou limpe o cache local.
- **PC não entra no domínio**: está usando DNS público em vez do DNS do AD.
- **E-mail rejeitado como spam**: falta o PTR (reverso) do IP do servidor de e-mail, ou SPF errado no TXT.
- **Nome interno não resolve na [[vpn]]**: a VPN não está entregando o DNS interno (split DNS).
