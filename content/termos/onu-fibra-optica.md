---
id: onu-fibra-optica
titulo: ONU e fibra óptica (LEDs PON e LOS)
tipo: termo
categoria: redes
nivel: basico
resumo: A ONU é a caixinha do provedor que transforma a luz da fibra em cabo de rede. Os LEDs PON e LOS dizem, sem nenhum comando, se o problema está na fibra.
sinonimos: [ONU, ONT, GPON, fibra, fibra óptica, LOS, LOS vermelho, PON, PON piscando, OLT, splitter, cordão óptico, conector verde, SC/APC, potência óptica, dBm, PPPoE, modo bridge, modem de fibra]
tags: [internet, fisica, provedor]
relacionados: [roteador, diagnostico-sem-internet, traceroute, failover-de-internet, nat, modelo-osi, nobreak]
---

## O que é?

A **ONU** (alguns provedores chamam de ONT) é o equipamento que o provedor instala na ponta da fibra óptica. Ela recebe **luz** pela fibra e entrega o sinal num **cabo de rede** comum, que vai para o seu [[roteador]].

- **GPON**: a tecnologia de fibra mais usada pelos provedores. Uma fibra sai da central (a **OLT**), passa por **splitters** (divisores) nas caixas dos postes e chega a dezenas de clientes.
- **Modo bridge**: a ONU só converte a luz em cabo. Quem faz o login no provedor (**PPPoE**, com usuário e senha do contrato), o [[nat]] e o Wi-Fi é o seu roteador. É o modo preferido na empresa.
- **Modo roteador**: a própria ONU faz login, NAT e Wi-Fi. Com outro roteador atrás, a rede fica com **duplo NAT**.
- **Cordão óptico**: o cabinho amarelo entre a tomada óptica da parede e a ONU. O conector **verde** é o SC/APC (ponta inclinada); o **azul** é o SC/UPC (ponta reta). Um não serve no lugar do outro.

> [!ANALOGIA]
> A fibra é um **cano que traz luz**, e a ONU é a **torneira** no fim dele. Se a água não chega (cano solto ou rompido na rua), não adianta reiniciar a torneira nem mexer no resto do encanamento da casa (o roteador e os computadores). O LED **LOS** é a torneira avisando: "não está chegando água".

```anatomia
titulo: Os LEDs da frente da ONU
linhas:
  - "[pwr:POWER] [pon:PON] [los:LOS] [lan:LAN]"
grupos:
  pwr: POWER | Verde = ligada. Apagado = sem energia (fonte, tomada, nobreak).
  pon: PON | **Aceso fixo** = registrada na central do provedor (normal). **Piscando** = chega luz, mas a central ainda não aceitou a ONU. **Apagado** = sem fibra.
  los: 'LOS | *Loss of Signal*, perda de sinal. **Apagado** = normal. **Vermelho** (fixo ou piscando) = não chega luz. Pode ser conector solto ou sujo, cordão dobrado, ou fibra rompida na rua.'
  lan: LAN | Aceso ou piscando = tem cabo e tráfego até o roteador. Apagado = cabo solto ou roteador desligado.
```

## Como funciona?

A OLT manda luz o tempo todo pela fibra. A ONU se registra nela com o número de série e, a partir daí, o roteador faz o login PPPoE **através** da ONU.

```cena
titulo: Da central do provedor até o PC (e o dia em que o conector soltou)
equipamentos:
  - id: pc
    tipo: pc
    nome: PC
    linhas: [192.168.1.20]
    pos: [0, 0.5]
  - id: rt
    tipo: roteador
    nome: Roteador
    linhas: [WAN sem IP]
    pos: [1, 0.5]
  - id: onu
    tipo: modem
    nome: ONU (bridge)
    linhas: [ligando...]
    pos: [2, 0.5]
  - id: spl
    tipo: patch
    nome: Splitter no poste
    linhas: [1 fibra → 16 clientes]
    pos: [3, 0]
  - id: olt
    tipo: internet
    nome: Provedor (OLT)
    linhas: [central de fibra]
    pos: [3, 1]
cabos: [pc - rt, rt - onu (WAN), onu - spl (fibra), spl - olt (fibra)]
tabelas:
  - id: olt
    titulo: ONUs na porta PON da OLT
    colunas: [Porta, Serial, Estado]
    linhas:
      - [PON 1/3, ATLS1A2B3C4D, offline]
passos:
  - texto: A OLT manda luz pela fibra o tempo todo. O splitter divide a mesma luz entre vários clientes da rua.
    envia: olt > spl > onu
    rotulo: luz (1490 nm)
    campos:
      Descida: 1490 nm (provedor → cliente)
      Subida: 1310 nm (cliente → provedor)
      Normal na ONU: entre -8 e -27 dBm
  - texto: A ONU responde com o **número de série**. A OLT confere o cadastro e aceita. O LED PON pisca e fica **fixo**.
    envia: onu > spl > olt
    rotulo: serial da ONU
    atualiza:
      onu: [PON fixo · LOS apagado]
    tabelas:
      olt:
        - [PON 1/3, ATLS1A2B3C4D, online ✔]
  - texto: O roteador faz o **login PPPoE** com o usuário e a senha do contrato. A ONU só deixa passar.
    envia: rt > onu > spl > olt
    rotulo: PPPoE login
    campos:
      Usuário: empresa@fibra
      Senha: a do contrato
  - texto: O provedor aceita e entrega o **IP público**. Agora o roteador tem internet e faz o NAT para a rede local.
    envia: olt > spl > onu > rt
    rotulo: IP 203.0.113.2
    tipo: resposta
    atualiza:
      rt: [WAN 203.0.113.2]
  - texto: Alguém arrasta o rack e o conector verde sai um pouco da ONU. A luz **não entra mais**. LOS vermelho, PON apagado.
    envia: olt > spl > onu
    rotulo: luz
    tipo: erro
    bloqueado: true
    atualiza:
      onu: [LOS vermelho ✘]
    tabelas:
      olt:
        - [PON 1/3, ATLS1A2B3C4D, LOS ✘]
  - texto: O roteador derruba a sessão e tenta o PPPoE de novo, sem parar, mas ninguém responde. O PC ainda pinga o roteador (a rede local está boa), e o `tracert` para no salto 1.
    envia: rt > onu
    rotulo: PPPoE sem resposta
    tipo: erro
    bloqueado: true
    atualiza:
      rt: [WAN sem IP]
```

## Como age nos equipamentos?

| POWER | PON | LOS | O que significa | O que fazer |
|---|---|---|---|---|
| Apagado | Apagado | Apagado | ONU sem energia | Tomada, fonte, [[nobreak]] |
| Verde | Fixo | Apagado | Normal: registrada no provedor | O problema está do roteador para dentro: PPPoE, cabo da WAN, configuração |
| Verde | Piscando | Apagado | Chega luz, mas a central não aceita a ONU | Provedor: ONU trocada sem cadastro, ou contrato bloqueado |
| Verde | Apagado | Vermelho | Não chega luz | Conector, cordão e tomada óptica. Tudo certo e continua? Fibra rompida: chamado no provedor |

O roteador também ajuda a separar os casos, pelo status do PPPoE:

- **Sem resposta** (o roteador pede e ninguém responde): a fibra ou a ONU. Olhe o LOS.
- **Falha na autenticação**: o pedido chegou no provedor e foi recusado. A fibra está boa; o problema é usuário, senha ou contrato.

```routeros
# MikroTik: status do PPPoE (flag R = conectado)
/interface pppoe-client print
/interface pppoe-client monitor pppoe-out1
# "connecting..." repetindo e nunca "connected" = o provedor não responde
/log print where topics~"pppoe"
```

Do lado do PC, o [[traceroute]] mostra a mesma coisa: o salto 1 (o roteador) responde e o resto é só `*`, ou o próprio roteador avisa `Rede de destino inacessível` (sem a WAN, ele não tem rota para fora).

> [!ATENCAO]
> **Nunca olhe dentro do conector nem da porta óptica.** O laser é invisível e pode machucar o olho. Se tirou o conector, limpe a ponta com uma caneta de limpeza óptica antes de encaixar de novo: poeira na ponta derruba o sinal. Encaixe até ouvir o **clique**.

## Na prática

> [!SITUACAO]
> **"A internet caiu, ninguém consegue nada."** Segunda-feira cedo, depois de uma faxina no sábado que arrastou o rack para limpar atrás.
>
> Testes: o PC pinga o roteador (`ping 192.168.1.1` responde), então a rede local está boa. O `tracert -d 8.8.8.8` para no salto 1. No painel do roteador, a internet aparece **desconectada**, com o PPPoE **sem resposta** (não é "falha na autenticação"). Na ONU: **LOS vermelho piscando** e PON apagado.
>
> Causa: o cordão óptico ficou esticado e o conector verde saiu alguns milímetros da ONU. Solução: encaixar até o clique (e limpar a ponta, se ele saiu de vez) e deixar uma folga no cordão, sem curva fechada. O LOS apaga, o PON pisca e fica fixo, e o roteador conecta sozinho em menos de um minuto.
>
> Se o LOS continuasse com o conector no lugar, o problema estaria na rua. Aí é chamado no provedor, informando "ONU com LOS vermelho desde as 8h, conector e cordão conferidos".

```fluxo
titulo: Todo mundo sem internet. O que a ONU diz?
nos:
  power:
    pergunta: O LED POWER da ONU está aceso?
    icone: modem
    opcoes:
      - Sim -> los
      - Não -> energia
  energia:
    fim: 'ONU sem energia. Confira a tomada, a fonte e o [[nobreak]]. Deixe a ONU no mesmo nobreak do roteador, senão qualquer queda de luz derruba a internet.'
    tipo: alerta
    icone: energia
  los:
    pergunta: E o LOS?
    opcoes:
      - Vermelho (fixo ou piscando) -> fibra
      - Apagado -> pon
  fibra:
    pergunta: O conector verde está encaixado até o clique, e o cordão sem dobra nem esticado?
    opcoes:
      - Não, estava solto ou dobrado -> conector
      - Sim, está tudo certo -> rua
  conector:
    fim: 'Encaixe até o clique (limpe a ponta se ele saiu de vez) e deixe folga no cordão. O LOS apaga, o PON fica fixo e o roteador reconecta sozinho.'
    tipo: ok
    icone: modem
  rua:
    fim: 'Fibra rompida ou problema na caixa da rua. Chamado no provedor com o LED LOS, o horário e os testes feitos. Reiniciar não resolve.'
    tipo: erro
    icone: internet
  pon:
    pergunta: O PON está fixo ou piscando?
    opcoes:
      - Fixo -> roteador
      - Piscando sem parar -> cadastro
  roteador:
    fim: 'A fibra está boa. Olhe o roteador: cabo da WAN, status do PPPoE (falha na autenticação = usuário, senha ou contrato) e o [[diagnostico-sem-internet]].'
    tipo: info
    icone: roteador
  cadastro:
    fim: 'Chega luz, mas o provedor não aceita a ONU: ONU trocada sem avisar, ou contrato bloqueado. Ligue para o provedor com o número de série da etiqueta.'
    tipo: alerta
    icone: internet
```

## Problemas comuns

- **Reiniciar com LOS vermelho**: não traz a luz de volta. Só faz perder tempo.
- **Cordão esticado ou dobrado** atrás do rack ou preso na porta do armário. Fibra não aceita curva fechada: deixe uma volta larga, do tamanho da palma da mão.
- **Conector sujo** depois de tirar e pôr: limpe antes de encaixar.
- **Verde em porta azul** (APC em UPC) ou adaptador errado: o sinal chega fraco.
- **ONU em modo roteador** com o roteador da empresa atrás: duplo NAT, e redirecionamento de porta e VPN dão problema. Peça o **modo bridge** ao provedor.
- **ONU fora do nobreak**: a energia pisca e a internet cai, mesmo com o resto ligado. Com dois links, veja [[failover-de-internet]].
