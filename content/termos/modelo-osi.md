---
id: modelo-osi
titulo: Modelo OSI
tipo: termo
categoria: redes
nivel: basico
resumo: O mapa em 7 camadas de como a comunicação em rede funciona. Na prática, é o melhor roteiro de troubleshooting que existe.
sinonimos: [OSI, camadas de rede, modelo TCP/IP, camada 2, camada 3]
tags: [fundamentos, troubleshooting]
relacionados: [endereco-mac, endereco-ip, tcp-udp-portas, switch, roteador]
---

## O que é?

O **modelo OSI** divide a comunicação em rede em 7 camadas, cada uma com uma responsabilidade. Quando alguém diz "isso é problema de camada 2", está usando o OSI.

| Camada | Nome | O que faz | Exemplos | Equipamento |
|---|---|---|---|---|
| 7 | Aplicação | O que o usuário usa | HTTP, [[dns]], [[ssh]], [[snmp]] | Servidor, proxy |
| 6 | Apresentação | Formato, criptografia | TLS, codificação | |
| 5 | Sessão | Mantém o diálogo | Sessões, RPC | |
| 4 | Transporte | Portas, entrega confiável ou não | [[tcp-udp-portas]] | [[firewall]] |
| 3 | Rede | Endereçamento e rotas entre redes | [[endereco-ip]], [[ping-icmp]] | [[roteador]] |
| 2 | Enlace | Entrega no mesmo segmento | [[endereco-mac]], Ethernet, [[vlan]] | [[switch]] |
| 1 | Física | Sinal elétrico, luz, rádio | Cabo, fibra, Wi-Fi | Cabo, transceiver (SFP) |

O modelo **TCP/IP**, que é o usado de verdade, junta tudo em 4 camadas: Acesso à rede (1+2), Internet (3), Transporte (4) e Aplicação (5+6+7). Mas todo mundo continua falando em "camada 2" e "camada 3" pelo OSI.

## Como funciona?

Quando você envia algo, cada camada **embrulha** o dado da camada de cima (encapsulamento):

1. **Aplicação**: os dados (ex.: requisição HTTP)
2. **Transporte**: vira *segmento*, ganha portas de origem/destino
3. **Rede**: vira *pacote*, ganha IPs de origem/destino
4. **Enlace**: vira *quadro*, ganha MACs de origem/destino
5. **Física**: vira bits no cabo

Do outro lado, cada camada desembrulha a sua parte e entrega para cima.

## Como age nos equipamentos?

- **[[switch]]** trabalha até a camada 2: olha MAC e VLAN.
- **[[roteador]]** trabalha até a camada 3: olha IP e rotas.
- **[[firewall]]** olha camadas 3 e 4 (IP e porta); os mais modernos ("next-gen") chegam na 7 e identificam a aplicação.
- **Switch camada 3** faz as duas coisas: comuta e roteia.

## Na prática

Use o OSI como **roteiro de diagnóstico, de baixo para cima**:

1. **Física**: o link está up? Tem luz na porta? Cabo/fibra ok?
2. **Enlace**: a porta está na [[vlan]] certa? O MAC aparece no switch?
3. **Rede**: tem IP? Pinga o [[gateway]]? Pinga um IP externo?
4. **Transporte**: a porta do serviço responde? (`Test-NetConnection host -Port 443`)
5. **Aplicação**: o [[dns]] resolve? O serviço está rodando? Login funciona?

Roteiro completo em [[diagnostico-sem-internet]].

## Problemas comuns

- **Pular camadas**: gastar meia hora no servidor web quando o cabo estava solto. Sempre comece pela camada 1.
- **"Camada 8"**: piada clássica para problema do usuário (senha errada, cabo desligado da tomada). Às vezes é verdade.
