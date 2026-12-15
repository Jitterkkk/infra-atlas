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

```camadas
titulo: As 7 camadas, de cima para baixo
camadas:
  - nome: 7 · Aplicação
    itens: [HTTP, DNS, SSH, RDP, SNMP]
    nota: O que o usuário usa. "O sistema não abre", "erro de login".
  - nome: 6 · Apresentação
    itens: [TLS/SSL, codificação]
    nota: Criptografia e formato dos dados. Certificado vencido mora aqui.
  - nome: 5 · Sessão
    itens: [sessão, login]
    nota: Abre, mantém e fecha conversas. Na prática, quase sempre tratada junto com a 7.
  - nome: 4 · Transporte
    itens: [TCP, UDP, portas]
    nota: Qual serviço dentro da máquina. Porta bloqueada no [[firewall]] é problema daqui.
  - nome: 3 · Rede
    itens: [IP, ICMP, roteador]
    nota: Endereço e caminho entre redes. Gateway errado, rota faltando.
  - nome: 2 · Enlace
    itens: [MAC, switch, VLAN, Wi-Fi]
    nota: Entrega dentro da mesma rede. VLAN errada na porta, loop.
  - nome: 1 · Física
    itens: [cabo, fibra, conector, sinal]
    nota: O meio físico. Cabo ruim, porta queimada, link apagado.
rodape: "Na hora de investigar um problema, comece **por baixo**: Física, Enlace, Rede... A primeira camada que falha é onde está o defeito."
```

> [!ANALOGIA]
> Pense numa **carta**. Você escreve o conteúdo (dados), põe num envelope com o nome do setor que vai ler (porta, camada 4), coloca dentro de outro envelope com o endereço completo (IP, camada 3), e cada transportadora no caminho coloca isso numa **malote com a etiqueta do próximo trecho** (MAC, camada 2). O caminhão e a estrada são a camada 1.

## Como funciona?

Quando você envia algo, cada camada **embrulha** o dado da camada de cima (encapsulamento):

1. **Aplicação**: os dados (ex.: requisição HTTP)
2. **Transporte**: vira *segmento*, ganha portas de origem/destino
3. **Rede**: vira *pacote*, ganha IPs de origem/destino
4. **Enlace**: vira *quadro*, ganha MACs de origem/destino
5. **Física**: vira bits no cabo

Do outro lado, cada camada desembrulha a sua parte e entrega para cima.

```anatomia
titulo: O que viaja no cabo é um pacote dentro do outro (encapsulamento)
linhas:
  - Quadro: "[c2:Ethernet (MACs)] [c3:IP (IPs)] [c4:TCP (portas)] [c7:GET /index.html] [c2:FCS]"
grupos:
  c2: Camada 2 | Cabeçalho com MAC de origem e destino, e um verificador de erros no fim (FCS). É trocado a cada roteador.
  c3: Camada 3 | IP de origem e destino. Vai do começo ao fim do caminho.
  c4: 'Camada 4 | Porta de origem e destino (ex.: 443). Diz qual programa recebe.'
  c7: 'Dados | O conteúdo de verdade: o pedido da página, o arquivo, o e-mail.'
rodape: "Cada equipamento lê só a parte que lhe interessa: o switch olha os MACs (azul), o roteador olha os IPs (laranja) e o firewall olha IPs e portas (verde)."
```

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

> [!SITUACAO]
> **"O sistema não abre."** Em vez de chutar, suba as camadas:
>
> 1. **Física**: o link da placa está aceso? Cabo no lugar? No Wi-Fi, sinal bom?
> 2. **Enlace**: pegou IP do [[dhcp]]? Se veio `169.254.x.x`, está na [[vlan]] errada ou sem DHCP.
> 3. **Rede**: `ping <gateway>` responde? E `ping <ip-do-servidor>`?
> 4. **Transporte**: `Test-NetConnection <servidor> -Port 443` dá `True`?
> 5. **Aplicação**: o serviço responde? Outro usuário consegue? Certificado vencido?
>
> A primeira camada que falha é onde está o problema. Anote no chamado até onde funcionou: isso economiza muito tempo de quem pegar depois.

## Problemas comuns

- **Pular camadas**: gastar meia hora no servidor web quando o cabo estava solto. Sempre comece pela camada 1.
- **"Camada 8"**: piada clássica para problema do usuário (senha errada, cabo desligado da tomada). Às vezes é verdade.
