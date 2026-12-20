---
id: n2-sem-internet
titulo: "O usuário diz: estou sem internet"
tipo: desafio
nivel: 2
ordem: 3
categoria: diagnostico
resumo: O chamado mais comum do suporte. Testar na ordem certa, de baixo para cima, e saber o que cada resultado descarta.
relacionados: [diagnostico-sem-internet, modelo-osi, gateway, dns, dhcp, traceroute, onu-fibra-optica, switch]
---

```questao
tipo: ordem
pergunta: Coloque os testes na ordem em que você deve fazê-los.
itens:
  - Conferir o cabo, a luz da porta ou se o Wi-Fi está conectado
  - Ver o IP, o gateway e o DNS com `ipconfig /all`
  - Dar `ping` no gateway
  - Dar `ping 8.8.8.8` para testar a saída para a internet
  - Testar o DNS com `nslookup`
  - Testar a porta do serviço com `Test-NetConnection`
explicacao: É o [[modelo-osi]] de baixo para cima. Cada teste que passa descarta uma camada inteira, e você para no primeiro que falhar. O roteiro completo está em [[diagnostico-sem-internet]].
revisar: [diagnostico-sem-internet, modelo-osi]
```

```questao
tipo: escolha
pergunta: Por que começar pela parte física (cabo, luz, Wi-Fi) e não pelo DNS?
certa: Porque cada camada depende da de baixo; com o cabo solto, todo teste de cima falha e engana você
erradas:
  - Porque o DNS nunca dá problema
  - Porque é o que o usuário costuma pedir
  - Porque o cabo é mais barato de trocar
explicacao: Se a camada 1 está ruim, o DNS também "falha", o gateway também "falha"... e você perde tempo no lugar errado. Começar por baixo garante que cada falha encontrada é a de verdade.
revisar: [modelo-osi]
```

```questao
tipo: escolha
pergunta: Só **um** usuário está sem internet. Os colegas da mesma sala navegam normalmente. Onde você procura primeiro?
certa: No PC dele e na porta do switch dele
erradas:
  - No link do provedor
  - No roteador da empresa
  - No DNS do provedor
explicacao: Se os outros da mesma rede navegam, o roteador, o link e o DNS estão bons. O que é diferente é o PC do usuário (cabo, placa, IP) ou a porta do switch onde ele está. Quando **todo mundo** cai, aí sim olhe roteador, link e energia.
revisar: [diagnostico-sem-internet]
```

```questao
tipo: multipla
pergunta: O PC pinga o gateway, mas não pinga `8.8.8.8`. Quais são causas possíveis?
certas:
  - Link do provedor fora do ar
  - Roteador sem rota padrão
  - NAT faltando ou errado no roteador
erradas:
  - Cabo do PC desconectado
  - DNS errado no PC
explicacao: Chegar no gateway prova que o PC, o cabo e a rede local estão bons, então não é o cabo. O DNS nem entra em jogo quando você pinga um IP. Sobra o caminho do roteador para fora, a [[tabela-de-roteamento]] e o [[nat]].
revisar: [diagnostico-sem-internet, nat, tabela-de-roteamento]
```

```questao
tipo: escolha
pergunta: O PC recebeu o IP `192.168.20.35`, mas a rede do setor é `192.168.1.0/24`. O que pode ser?
certa: A porta do switch está na VLAN errada, ou há um DHCP "pirata" na rede
erradas:
  - O DNS está fora do ar
  - O provedor trocou o IP público
  - A placa de rede está queimada
explicacao: O IP veio de um DHCP que não é o certo para aquele setor. Ou a porta está em outra [[vlan]], ou alguém ligou na rede um roteador doméstico, que virou um [[dhcp]] a mais distribuindo a faixa dele.
revisar: [dhcp, vlan]
```

```questao
tipo: escolha
pergunta: O sistema web do cliente não abre, mas os outros sites abrem. `Test-NetConnection sistema.cliente.com.br -Port 443` responde `TcpTestSucceeded True`. Onde está o problema?
certa: No próprio sistema, na conta do usuário ou no navegador (cache, proxy)
erradas:
  - No firewall
  - No DNS
  - No link do provedor
explicacao: Se a porta 443 responde, o nome foi resolvido e a rede e o [[firewall]] estão deixando passar. O problema está acima disso. Teste numa janela anônima ou em outro navegador, e com outro usuário.
revisar: [diagnostico-sem-internet, tcp-udp-portas]
```

```questao
tipo: escolha
pergunta: Você vai escalar o chamado para o N2. O que precisa estar anotado nele?
certa: Cada teste que você fez e o resultado de cada um
erradas:
  - Só a frase do usuário
  - Só o nome do PC
  - Nada, porque o N2 vai refazer tudo mesmo
explicacao: Uma anotação como "ping no gateway ok, `8.8.8.8` falhou, roteador sem internet" já aponta a camada com problema e evita que quem pegar depois comece do zero. Ver [[diagnostico-sem-internet]].
revisar: [diagnostico-sem-internet]
```

```questao
tipo: escolha
pergunta: 'Ninguém do escritório navega. O PC pinga o roteador `192.168.1.1` normalmente, e o tracert dá isto. No painel do roteador, o PPPoE aparece "desconectado", sem resposta do provedor. Qual é o próximo passo?'
saida: |
  Rastreando a rota para 8.8.8.8
  com no máximo 30 saltos:

    1    <1 ms    <1 ms    <1 ms  192.168.1.1
    2  192.168.1.1  relatórios: Rede de destino inacessível.

  Rastreamento concluído.
linguagem: texto
certa: Olhar os LEDs da ONU, principalmente o LOS
erradas:
  - Trocar o DNS dos PCs para 8.8.8.8
  - Redigitar a senha do PPPoE no roteador
  - Reiniciar o switch do escritório
explicacao: 'O salto 1 responde, então a rede local está boa. O próprio roteador avisa que não tem caminho para fora, e o PPPoE nem chega a recusar a senha: o pedido não está chegando no provedor. Isso aponta para baixo do roteador: a fibra. **LOS vermelho** na ONU = não chega luz (conector solto, cordão dobrado ou fibra rompida). Ver [[onu-fibra-optica]] e [[traceroute]].'
revisar: [onu-fibra-optica, traceroute]
```

```questao
tipo: associar
pergunta: Ligue o que a ONU mostra ao que isso quer dizer.
pares:
  - [LOS vermelho, Não chega luz pela fibra]
  - [PON piscando sem parar, Chega luz mas o provedor não aceita a ONU]
  - [PON fixo e LOS apagado, Fibra boa; o problema está do roteador para dentro]
  - [POWER apagado, ONU sem energia]
explicacao: 'O LOS (*Loss of Signal*) só acende quando falta luz. O PON fica fixo quando a ONU está registrada na central (OLT) e pisca enquanto tenta. Com PON fixo e LOS apagado, a fibra está boa e o problema é PPPoE, cabo da WAN ou configuração. Ver [[onu-fibra-optica]].'
revisar: [onu-fibra-optica]
```

```questao
tipo: escolha
pergunta: 'De manhã a rede inteira parou: ninguém imprime, o sistema não abre e nem o ping no gateway responde. No rack, todos os LEDs do switch piscam juntos, rápido e sem parar. A recepcionista conta que ontem "arrumou um cabo solto". Qual a causa mais provável?'
certa: Um loop no switch, com tempestade de broadcast
erradas:
  - O DHCP do roteador acabou os endereços
  - A internet caiu no provedor
  - Um vírus está mandando tráfego de um dos PCs
explicacao: 'Tudo parou ao mesmo tempo, inclusive o que nem passa pela internet (impressora, ping no gateway), e os LEDs piscam em sincronia: é **loop**. O cabo "arrumado" provavelmente ficou com as duas pontas no mesmo switch (ou ligando dois switches por um segundo caminho). Switch comum não tem STP para bloquear. Tire uma das pontas e a rede volta na hora. Ver [[switch]] e [[rack-e-cabeamento]].'
revisar: [switch, rack-e-cabeamento]
```
