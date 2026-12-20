---
id: diagnostico-sem-internet
titulo: Diagnóstico – "está sem internet"
tipo: procedimento
categoria: diagnostico
nivel: basico
resumo: Roteiro de camada em camada para descobrir onde a conexão quebra, do cabo ao DNS. Serve para uma máquina ou para o cliente inteiro.
sinonimos: [sem internet, internet caiu, rede caiu, não navega, troubleshooting, sem conexão]
tags: [diagnostico, troubleshooting, roteiro]
relacionados: [modelo-osi, ping-icmp, traceroute, gateway, dns, dhcp, comandos-de-rede, failover-de-internet, onu-fibra-optica]
---

## Quando usar

- "Está sem internet", "o sistema não abre", "a rede caiu".
- Alerta de link fora no [[zabbix]].

## Antes de começar

Faça três perguntas, que já cortam metade do caminho:

1. **Quem** está sem? Uma máquina, um setor, ou todo mundo?
2. **O quê** não funciona? Tudo, ou só um site/sistema?
3. **Desde quando**? Algo mudou (troca de equipamento, queda de energia, mudança de configuração)?

| Resposta | Suspeito principal |
|---|---|
| Só uma máquina | Cabo, Wi-Fi, IP/DHCP, configuração da máquina |
| Um setor/andar | [[switch]] daquele setor, [[vlan]], uplink |
| Todo mundo | [[roteador]]/firewall, link do provedor, energia ([[nobreak]]). Com dois links, veja [[failover-de-internet]] |
| Só um sistema | O sistema em si, [[dns]] ou [[firewall]] |

## Passo a passo

Siga o [[modelo-osi]] de baixo para cima. Pare quando achar a falha.

### 1. Física

- Cabo conectado, luz na porta? Wi-Fi conectado na rede certa?
- No equipamento de rede: a porta está *up*?
- **Todo mundo sem internet** num link de fibra: olhe as luzes da ONU antes de qualquer comando. **LOS vermelho** = não chega luz (conector solto, cordão dobrado ou fibra rompida). Reiniciar não resolve. Ver [[onu-fibra-optica]].

### 2. Endereço IP

```powershell
ipconfig /all
```

- IP `169.254.x.x` → não pegou [[dhcp]]. Tente `ipconfig /renew`.
- IP de outra faixa → [[vlan]] errada ou DHCP pirata.
- Confira [[gateway]] e [[dns]] recebidos.

### 3. Rede local (gateway)

```powershell
ping <gateway>
```

- **Não responde**: problema na rede local (switch, VLAN, Wi-Fi, o próprio roteador). Teste de outra máquina do mesmo setor.

### 4. Saída para a internet

```powershell
ping 8.8.8.8
tracert -d 8.8.8.8
```

- **Gateway responde, 8.8.8.8 não**: problema do roteador para fora: link do provedor, [[nat]], rota padrão. O [[traceroute]] mostra onde para.
- Do roteador: `/tool ping 8.8.8.8` (MikroTik) ou `ping 8.8.8.8` (Cisco). Se o roteador navega e a LAN não, é NAT/firewall.

### 5. DNS

```powershell
nslookup google.com
nslookup google.com 8.8.8.8
```

- **IP funciona, nome não**: [[dns]]. Se responde com `8.8.8.8` e não com o servidor padrão, o problema é o DNS configurado.

### 6. Serviço específico

```powershell
Test-NetConnection sistema.cliente.com.br -Port 443
```

- **Porta não responde**: [[firewall]] ou o serviço está fora.
- **Porta responde**: problema na aplicação, no login ou no navegador (cache, proxy).

> [!DICA]
> Anote o resultado de cada teste no chamado. Mesmo que você precise escalar, quem pegar depois não começa do zero.

## Checklist

- [ ] Identifiquei o escopo (uma máquina, setor, todos)
- [ ] Física ok (link/luz/Wi-Fi)
- [ ] IP, máscara, gateway e DNS corretos
- [ ] Pinga o gateway
- [ ] Pinga 8.8.8.8
- [ ] Resolve nomes
- [ ] Porta do serviço responde
- [ ] Causa registrada no chamado

## Se der errado

- **Tudo ok nos testes, mas o usuário diz que não funciona**: peça para reproduzir com você vendo. Pode ser um site específico, proxy no navegador ou credencial.
- **Intermitente**: deixe `ping -t <gateway>` e `ping -t 8.8.8.8` rodando lado a lado; quem falha primeiro mostra onde está o problema. Olhe também os gráficos de perda e latência no [[zabbix]].
- **Link do provedor fora**: abra chamado com o provedor informando o circuito/designação e os testes já feitos.
