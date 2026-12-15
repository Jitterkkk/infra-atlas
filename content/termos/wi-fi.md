---
id: wi-fi
titulo: Wi-Fi e access point
tipo: termo
categoria: redes
nivel: basico
resumo: Rede local sem fio. O access point (AP) transforma o cabo em sinal de rádio; padrão, frequência, posição e segurança decidem se o Wi-Fi presta.
sinonimos: [wifi, wireless, rede sem fio, WLAN, access point, AP, 802.11, SSID, BSSID, Wi-Fi 6, Wi-Fi 7, 2.4 GHz, 5 GHz, WPA2, WPA3, WEP, roaming, PoE, repetidor, mesh]
tags: [sem-fio, camada-2]
relacionados: [rede-de-visitantes, switch, vlan, dhcp, endereco-mac, rack-e-cabeamento]
---

## O que é?

Wi-Fi é a família de padrões **IEEE 802.11** para rede local sem fio. O **access point (AP)** fica ligado por cabo ao [[switch]] e estende a rede pelo ar. Cada rede tem um nome, o **SSID**, e cada rádio de cada AP tem um MAC próprio, o **BSSID**.

O "roteador Wi-Fi" de casa é roteador + switch + AP numa caixa só. Em empresa, o normal é separar: o [[roteador]] ou firewall roteia, e os APs (geralmente no teto) só cuidam do sinal. Eles costumam receber energia pelo próprio cabo de rede, o **PoE** (*Power over Ethernet*), vinda de um switch PoE ou de um injetor PoE.

> [!ANALOGIA]
> O AP é um **alto-falante numa sala**. Um alto-falante só, no canto e no volume máximo, faz quem está do outro lado não ouvir direito e quem está na rua ouvir sem ser convidado. Dois alto-falantes no meio do ambiente, com volume moderado, cobrem a sala toda sem vazar. **2,4 GHz** é uma voz grave: vai longe e atravessa parede, mas tem muita gente falando ao mesmo tempo. **5 GHz** é uma voz mais aguda: alcança menos, mas é mais clara e tem mais "faixas" livres.

```camadas
titulo: Os padrões de Wi-Fi, do mais novo ao mais antigo
camadas:
  - nome: Wi-Fi 7 (802.11be)
    tag: 2024
    itens: ["2,4 · 5 · 6 GHz", Canais de até 320 MHz, Várias faixas ao mesmo tempo]
    nota: Faz sentido quando a maioria dos aparelhos também for Wi-Fi 7.
  - nome: Wi-Fi 6 e 6E (802.11ax)
    tag: 2019
    itens: ["2,4 e 5 GHz", 6E também em 6 GHz, Muitos aparelhos ao mesmo tempo]
    nota: O padrão atual para empresas. Lida bem com escritório cheio.
  - nome: Wi-Fi 5 (802.11ac)
    tag: 2013
    itens: [Só 5 GHz]
    nota: Ainda comum e funcional.
  - nome: Wi-Fi 4 (802.11n)
    tag: 2009
    itens: ["2,4 e 5 GHz"]
    nota: Antigo. Hora de planejar a troca.
  - nome: 802.11b e 802.11g
    tag: 1999 a 2003
    itens: [11 e 54 Mbps, Só 2,4 GHz]
    nota: Peça de museu. APs dessa época costumam aceitar apenas WEP, que é quebrado em minutos.
rodape: As velocidades dos anúncios são teóricas e somadas. Na prática, cada aparelho vê uma fração delas.
```

## Como funciona?

| | 2,4 GHz | 5 GHz | 6 GHz |
|---|---|---|---|
| Alcance | Maior | Médio | Menor |
| Canais sem sobreposição | Só 3 (1, 6 e 11) | Vários | Muitos |
| Interferência | Alta (vizinhos, micro-ondas, Bluetooth) | Baixa | Muito baixa |
| Use para | Aparelhos antigos, IoT, lugares longe do AP | Notebooks e celulares | Aparelhos Wi-Fi 6E/7 |

| Segurança | Situação |
|---|---|
| Aberta | Nada criptografado. Só para visitantes, com portal |
| **WEP** | Quebrada em minutos. Desligue |
| WPA (TKIP) | Obsoleta |
| **WPA2-Personal** (AES) | Mínimo aceitável, com senha longa |
| **WPA3-Personal** (SAE) | Atual. Use "WPA2/WPA3" (modo misto) se houver aparelhos antigos |
| WPA2/WPA3-**Enterprise** (802.1X) | Cada pessoa entra com o próprio login. Desligou o funcionário, desligou o Wi-Fi dele |

```cena
titulo: Conectando no Wi-Fi e trocando de AP sem cair
equipamentos:
  - id: nb
    tipo: notebook
    nome: Notebook
    linhas: [sinal AP 1 forte]
    pos: [0, 0.5]
  - id: ap1
    tipo: ap
    nome: AP 1 (teto)
    linhas: [canal 36]
    pos: [1, 0]
  - id: ap2
    tipo: ap
    nome: AP 2 (teto)
    linhas: [canal 149]
    pos: [1, 1]
  - id: sw
    tipo: switch
    nome: Switch PoE
    pos: [2, 0.5]
  - id: gw
    tipo: roteador
    nome: Gateway (DHCP)
    linhas: [192.168.1.1]
    pos: [3, 0.5]
cabos: [nb ~ ap1, nb ~ ap2, ap1 - sw (PoE), ap2 - sw (PoE), sw - gw]
passos:
  - texto: Os dois APs anunciam o **mesmo SSID** várias vezes por segundo, num pacote chamado *beacon*. É isso que aparece na lista de redes do celular.
    envia: [ap1 > nb, ap2 > nb]
    rotulo: Beacon
    tipo: broadcast
    campos:
      SSID: Escritorio
      Segurança: WPA3
      BSSID: o MAC do rádio de cada AP
  - texto: O notebook escolhe o AP com **melhor sinal** (o AP 1) e se associa a ele.
    envia: nb > ap1
    rotulo: Associar
  - texto: "Com WPA3, a senha **nunca trafega**: os dois provam que conhecem a senha e combinam uma chave de criptografia que vale só para essa conexão."
    envia: ap1 > nb
    rotulo: Chaves
    tipo: resposta
    campos:
      A senha trafega?: não
      Chave: única por aparelho e por conexão
  - texto: Conectado no rádio, o notebook ainda precisa de IP. O pedido de [[dhcp]] passa pelo AP e pelo switch como se fosse cabo.
    envia: nb > ap1 > sw > gw
    rotulo: DHCP
    tipo: broadcast
  - texto: A pessoa leva o notebook para a sala de reunião. O sinal do AP 1 enfraquece e o notebook **troca para o AP 2** (roaming). Mesmo SSID, mesma senha, mesmo IP.
    envia: nb > ap2
    rotulo: Reassociar
    atualiza:
      nb: [sinal AP 2 forte]
  - texto: Os APs recebem energia pelo próprio cabo de rede (**PoE**). Basta um cabo até o teto, sem tomada perto do AP.
    envia: [sw > ap1, sw > ap2]
    rotulo: Dados + PoE
    tipo: resposta
```

## Como age nos equipamentos?

- **AP avulso x controlado**: em vez de configurar AP por AP, uma controladora (UniFi, Omada, Aruba Instant On, Meraki) configura todos juntos: SSIDs, canais, potência, roaming e rede de visitantes.
- **Posição**: no teto, no centro da área de uso, longe de metal, espelho e quadro elétrico. Nunca dentro de armário ou num canto em cima de um móvel.
- **Potência**: mais não é melhor. AP no máximo faz o celular "grudar" num AP distante e espalha sinal para a rua. Reduza a potência em 2,4 GHz e prefira 5 GHz (*band steering*).
- **Canais**: em 2,4 GHz use só 1, 6 ou 11. Em 5 GHz, os canais **DFS** (52 a 144) podem mudar sozinhos se o AP detectar radar.
- **Um SSID por finalidade**, cada um na sua [[vlan]]: corporativo e [[rede-de-visitantes]]. Evite criar muitos SSIDs: cada um gasta tempo de antena com beacons.
- **PoE**: confira o padrão e o consumo do AP (802.3af até 15,4 W, 802.3at/PoE+ até 30 W) e o orçamento de watts do switch.

## Na prática

```powershell
netsh wlan show interfaces            # rede atual, AP (BSSID), canal, sinal e velocidade
netsh wlan show networks mode=bssid   # todas as redes e APs que o notebook enxerga, com canal
netsh wlan show wlanreport            # relatório HTML de conexões e quedas dos últimos 3 dias
```

```bash
nmcli dev wifi list                   # redes visíveis, canal e sinal
iw dev wlan0 link                     # AP conectado e taxa atual
```

```anatomia
titulo: O que olhar no netsh wlan show interfaces
linhas:
  - "SSID : [ssid:Escritorio]"
  - "BSSID : [bssid:9c:05:d6:aa:10:01]"
  - "Tipo de rádio : [radio:802.11ax]"
  - "Autenticação : [auth:WPA3-Personal]"
  - "Canal : [canal:36]"
  - "Taxa de recepção (Mbps) : [rx:960]"
  - "Sinal : [sinal:92%]"
grupos:
  ssid: Nome da rede | O que aparece na lista do celular.
  bssid: AP conectado | O MAC do rádio do AP. Com vários APs, é assim que você sabe **em qual** o notebook está.
  radio: Padrão | 802.11ax é Wi-Fi 6. Se aparecer 802.11n num lugar com APs novos, o limite pode ser a placa do notebook.
  auth: Segurança | WPA2 ou WPA3. WEP ou "Aberta" na rede da empresa é achado crítico.
  canal: Canal | De 1 a 13 é 2,4 GHz. De 36 para cima é 5 GHz.
  rx: Velocidade | A taxa negociada agora. Cai quando o sinal piora.
  sinal: Sinal | Abaixo de uns 60%, chamada de vídeo começa a falhar.
```

> [!SITUACAO]
> **"O Wi-Fi é ótimo na recepção e péssimo na sala de reunião. E o pessoal do estacionamento pega o sinal."** Típico de **um AP só, no canto, com potência no máximo**.
>
> 1. Ande com o notebook pelas salas (e do lado de fora) rodando `netsh wlan show interfaces`: anote sinal, canal e taxa. Um app de mapa de calor (WiFiman, por exemplo) ajuda a ver a cobertura.
> 2. Veja os vizinhos: `netsh wlan show networks mode=bssid`. Muitas redes no mesmo canal de 2,4 GHz = congestionamento.
> 3. Solução: APs **no teto**, no centro das áreas de uso, um segundo AP onde o sinal é ruim, mesmo SSID nos dois, 2,4 GHz com potência baixa e preferência por 5 GHz. Depois, meça de novo, inclusive do lado de fora: o sinal **não** deve chegar forte na rua.

## Problemas comuns

- **Conecta mas não navega**: não pegou IP (o [[dhcp]] da VLAN daquele SSID não responde) ou falta aceitar o portal de visitantes.
- **Cai sempre no mesmo lugar**: é a borda de cobertura entre dois APs, ou um canal congestionado. O `wlanreport` mostra os horários das quedas.
- **Celular preso num AP distante**: potência alta demais. Diminua a potência ou ajuste o sinal mínimo na controladora.
- **Aparelho antigo não enxerga a rede**: só fala 2,4 GHz, ou não suporta WPA3. Use o modo misto WPA2/WPA3.
- **Repetidor**: corta a velocidade e complica o diagnóstico. Prefira AP cabeado (ou mesh com ligação cabeada entre os pontos).
- **Roteador doméstico usado como AP**: desligue o DHCP dele, senão vira um DHCP pirata na rede.
