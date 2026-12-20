---
id: nobreak
titulo: Nobreak (UPS)
tipo: termo
categoria: equipamentos
nivel: basico
resumo: Equipamento com bateria que mantém servidor e rede ligados nas quedas de energia e avisa o servidor para desligar com segurança antes da bateria acabar.
sinonimos: [UPS, no-break, bateria, autonomia, senoidal, VA, watts, religamento automático, restore on AC power loss, NUT, PowerChute, queda de luz, falta de energia]
tags: [energia, infraestrutura-fisica, continuidade]
relacionados: [backup, rack-e-cabeamento, switch, roteador, zabbix, servidor, idrac-ilo, checklist-visita-tecnica]
---

## O que é?

O nobreak (em inglês **UPS**, *Uninterruptible Power Supply*) fica entre a tomada e os equipamentos. Com energia normal, ele repassa a energia e mantém a bateria carregada. Quando a energia cai, a bateria assume **sem os equipamentos perceberem**.

Ele **não** existe para manter tudo funcionando por horas. O papel dele é:

1. Segurar as quedas e oscilações curtas, que são a maioria (segundos).
2. Nas quedas longas, dar tempo para o servidor **desligar sozinho e com segurança**.

> [!ANALOGIA]
> O nobreak é um **gerador de hospital em miniatura**, com fôlego curto: não mantém o prédio funcionando por um dia, mas dá tempo de terminar a cirurgia e fechar o paciente com calma. Sem ele, cada piscada de luz é um "desligar puxando da tomada", e é isso que corrompe dados e desgasta discos.

```anatomia
titulo: Lendo a etiqueta de um nobreak
linhas:
  - Potência: "[va:1500 VA] / [w:1050 W]"
  - Tipo: "[onda:senoidal pura] · [topo:line-interactive]"
  - Bateria: "[bat:2 × 12 V 9 Ah] · [tensao:entrada bivolt, saída 115 V]"
grupos:
  va: Potência aparente (VA) | O número grande do anúncio. Sozinho, engana.
  w: Potência real (W) | **É o que importa.** Some os watts dos equipamentos e deixe uns 30% de folga.
  onda: Forma de onda | **Senoidal pura** imita a energia da rua. Fontes de servidor (com PFC ativo) podem desligar na hora com onda "semi-senoidal" (PWM).
  topo: Tipo | Line-interactive corrige oscilações sem gastar bateria. O **online** (dupla conversão) é o mais protegido e o mais caro.
  bat: Baterias | Duram de 2 a 3 anos. Mais baterias e mais Ah = mais autonomia.
  tensao: Tensão | Confira se a saída bate com o que os equipamentos esperam.
rodape: 'Um nobreak de **600 VA** entrega uns 300 a 360 W: pouco para servidor, switch e modem juntos. E sem bateria boa, ele é só uma régua cara.'
```

## Como funciona?

Na queda longa, quem desliga o servidor é um **software** (do fabricante do nobreak, ou o NUT no Linux), avisado pelo cabo USB ou pela rede. E quem liga o servidor de volta é a **BIOS**, se estiver configurada para isso.

```cena
titulo: Uma queda de luz longa, do começo ao fim
equipamentos:
  - id: rua
    tipo: energia
    nome: Rede elétrica
    linhas: [energia ok]
    pos: [0, 0.5]
  - id: ups
    tipo: nobreak
    nome: Nobreak
    linhas: [na tomada · 100%]
    pos: [1, 0.5]
  - id: srv
    tipo: servidor
    nome: Servidor
    linhas: [ligado]
    pos: [2, 0]
  - id: sw
    tipo: switch
    nome: Switch e modem
    linhas: [ligados]
    pos: [2, 1]
cabos: [rua - ups (tomada), ups - srv (energia + USB), ups - sw (energia)]
passos:
  - texto: Energia normal. A rede elétrica alimenta o nobreak, que repassa para os equipamentos e mantém a bateria cheia.
    envia: rua > ups > srv
    rotulo: Energia
  - texto: A luz cai. Em milissegundos a bateria assume. Servidor, switch e modem **nem piscam**.
    envia: [ups > srv, ups > sw]
    rotulo: Bateria
    tipo: resposta
    atualiza:
      rua: [sem energia ✘]
      ups: [na bateria · 100%]
  - texto: Pelo cabo USB, o nobreak avisa o servidor que está na bateria. O software instalado no servidor começa a acompanhar a carga.
    envia: ups > srv
    rotulo: Na bateria
    campos:
      Cabo: USB (ou placa de rede no nobreak)
      Software: do fabricante ou NUT
  - texto: A queda é longa. Com a bateria em 30%, o software manda o Windows **desligar com segurança**. Ele fecha os arquivos, para os serviços e desliga.
    envia: ups > srv
    rotulo: Desligue!
    tipo: erro
    atualiza:
      ups: [na bateria · 30%]
      srv: [desligando com segurança]
  - texto: Logo depois, o nobreak corta as próprias saídas (ou a bateria acaba). Tudo apagado, mas o servidor já estava desligado direito. **Nada corrompido.**
    destaque: [ups]
    atualiza:
      ups: [saídas desligadas]
      srv: [desligado ✔ sem dano]
      sw: [desligados]
  - texto: "A luz volta. O nobreak liga as saídas e recarrega a bateria. O servidor só liga sozinho se a BIOS estiver em **sempre ligar** quando a energia voltar. Se estiver em \"último estado\", ele fica desligado, porque o último estado foi... desligado."
    envia: rua > ups > srv
    rotulo: Energia
    tipo: resposta
    campos:
      BIOS (desktop): Restore on AC Power Loss = Power On
      HPE (RBSU ou iLO): Automatic Power-On = Always Power On
      Dell (BIOS ou iDRAC): AC Power Recovery = On
    atualiza:
      rua: [energia ok]
      ups: [na tomada · carregando]
      srv: [ligando sozinho ✔]
      sw: [ligados]
```

## Como age nos equipamentos?

| Equipamento | Onde configurar o religamento | Opção |
|---|---|---|
| Desktop comum | BIOS/UEFI, menu de energia | *Restore on AC Power Loss* ou *After Power Failure* = **Power On** |
| HPE ProLiant | RBSU (F9) ou iLO | *Automatic Power-On* = **Always Power On** |
| Dell PowerEdge | BIOS (F2) ou [[idrac-ilo|iDRAC]] | *AC Power Recovery* = **On** |
| Lenovo ThinkSystem | UEFI ou XClarity Controller | *Power Restore Policy* = **Always On** |

- **Software de desligamento**: PowerChute (APC), o software do fabricante nacional (SMS, NHS, TS Shara e outros) ou o **NUT** no Linux, que também roda em NAS Synology/QNAP e em pfSense.
- **Um nobreak, vários servidores**: o cabo USB vai num só. Os outros escutam pela rede (servidor NUT ou agente de rede do fabricante). Em hypervisor, desligue as VMs antes do host.
- **Monitoramento**: nobreaks com placa de rede respondem a [[snmp]] e entram no [[zabbix]] (carga, bateria, autonomia, "na bateria").
- **No rack**: nobreak de rack embaixo (é pesado), ligado numa tomada de **circuito dedicado com aterramento**. Ver [[rack-e-cabeamento]].
- **Impressora laser fora do nobreak**: ao aquecer, ela puxa um pico de corrente que dispara a proteção de sobrecarga.

## Na prática

No Linux com NUT:

```bash
upsc nobreak@localhost
```

```anatomia
titulo: Lendo a saída do upsc
linhas:
  - "battery.charge: [carga:100]"
  - "battery.runtime: [aut:1260]"
  - "input.voltage: [ent:127.0]"
  - "ups.load: [load:38]"
  - "ups.status: [st:OL]"
grupos:
  carga: Bateria | Carga em %.
  aut: Autonomia | Em segundos. 1260 s = 21 minutos com a carga atual.
  ent: Tensão da rua | Variações grandes indicam rede elétrica ruim.
  load: Carga | % da capacidade em uso. Acima de 80%, falta folga.
  st: Estado | **OL** = na tomada. **OB** = na bateria. **LB** = bateria baixa. **RB** = trocar a bateria.
```

No Windows, os desligamentos sem aviso ficam registrados:

```powershell
# 41 e 6008 = o servidor desligou "de repente" (queda sem nobreak funcionando, travamento)
Get-WinEvent -FilterHashtable @{LogName='System'; Id=41,6008} -MaxEvents 10 |
  Format-Table TimeCreated, Id, Message -Wrap
```

> [!SITUACAO]
> **"Toda vez que falta luz, alguém tem que ir ao escritório religar o servidor."** Duas causas juntas:
>
> 1. **A bateria do nobreak morreu**: na queda, ele desliga junto. Confirme com o teste do próprio nobreak (botão ou software) e com os eventos 41/6008 no servidor coincidindo com as quedas.
> 2. **A BIOS está em "último estado" ou "desligado"**: quando a luz volta, o servidor fica esperando alguém apertar o botão.
>
> Solução: bateria nova e teste de autonomia, BIOS em **sempre ligar**, software de desligamento instalado e configurado para também **desligar as saídas do nobreak** depois do desligamento. Se o nobreak é pequeno para a carga (600 VA para servidor e rede), planeje a troca por um senoidal maior.

## Problemas comuns

- **"Falta luz e a internet cai, mesmo com nobreak"**: o servidor e o switch ficam de pé, mas o **roteador** ou a **ONU/modem** estão ligados na régua da parede. Siga cada cabo de força até a tomada: tudo o que a internet precisa vai no nobreak. Ver [[checklist-visita-tecnica]].
- **Bateria velha**: o nobreak "funciona" até o dia da queda. Troque a cada 2 a 3 anos e faça teste de autonomia em horário combinado.
- **O servidor não religou, mesmo com a BIOS certa**: a luz voltou **antes** da bateria acabar, então o nobreak nunca cortou a energia e o servidor não "viu" a volta. Configure o software para desligar as saídas do nobreak depois de desligar o servidor.
- **Desliga na hora em que vai para a bateria**: sobrecarga, ou onda semi-senoidal com fonte de servidor PFC ativa.
- **Autonomia de segundos**: carga acima de 80% ou bateria fraca.
- **Bipando o tempo todo**: bateria ruim ou sobrecarga. Não silencie e esqueça.
- **Impressora laser ligada no nobreak**: pico de corrente e sobrecarga. Ligue direto na tomada.
