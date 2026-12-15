---
id: n3-vlan-nat-firewall
titulo: VLAN, NAT e firewall
tipo: desafio
nivel: 3
ordem: 2
categoria: redes
resumo: Separar redes no switch, levar todo mundo para a internet com um IP só e ler regras de firewall como o roteador lê.
relacionados: [vlan, nat, firewall, rede-de-visitantes, switch]
---

```questao
tipo: escolha
pergunta: A porta do switch que vai até o access point precisa levar a rede corporativa (VLAN 10) e a de visitantes (VLAN 50). Como ela fica configurada?
certa: Trunk, levando as VLANs 10 e 50 marcadas (tagged)
erradas:
  - Access na VLAN 10
  - Access na VLAN 50
  - "Desligada: access point não usa VLAN"
explicacao: Uma porta access carrega uma VLAN só. Quando o mesmo cabo leva várias redes, a porta é trunk e cada quadro vai com a etiqueta da sua [[vlan]]. O AP lê a etiqueta e joga cada SSID na rede certa.
revisar: [vlan]
```

```questao
tipo: escolha
pergunta: E a porta onde fica o PC do financeiro, como deve estar?
certa: Access, na VLAN do financeiro
erradas:
  - Trunk com todas as VLANs
  - Trunk só com a VLAN 1
  - Em modo de espelhamento
explicacao: PC comum não entende etiqueta de VLAN, então a porta é access e o [[switch]] cuida de colocar o tráfego na VLAN certa. Trunk na porta do usuário é um risco, porque ele poderia alcançar outras redes.
revisar: [vlan, switch]
```

```questao
tipo: escolha
pergunta: Dentro da rede todos usam `192.168.1.x`. Como eles navegam na internet com um único IP público?
certa: O roteador faz NAT, trocando o IP de origem pelo IP público e anotando quem pediu o quê
erradas:
  - Cada PC recebe um IP público do provedor
  - O DNS converte os IPs privados em públicos
  - O switch traduz os endereços
explicacao: É o [[nat]] de saída (no MikroTik, `masquerade`). O roteador guarda uma tabela de conexões e, quando a resposta chega no IP público, sabe para qual PC devolver.
revisar: [nat]
```

```questao
tipo: multipla
pergunta: Um sistema precisa receber conexões da internet na porta 443 de um servidor interno, o `192.168.1.10`. O que precisa existir no roteador?
certas:
  - Um redirecionamento de porta (dst-nat) do IP público, porta 443, para o 192.168.1.10
  - Uma regra de firewall permitindo esse tráfego
erradas:
  - Um IP público configurado na placa do servidor
  - Desligar o firewall do roteador
  - Uma VLAN nova só para o servidor
explicacao: O [[nat]] (o "port forward") leva o tráfego até o servidor, e o [[firewall]] decide quem pode usar. Abrir porta é sempre um risco; limite a origem quando der e, para acesso administrativo, prefira [[vpn]].
revisar: [nat, firewall]
```

```questao
tipo: escolha
pergunta: Um visitante (`192.168.50.23`) tenta imprimir na impressora `192.168.1.50`. A lista `redes-internas` contém `192.168.1.0/24`. Com as regras abaixo, o que acontece?
linguagem: routeros
saida: |
  /ip firewall filter
  add chain=forward action=accept connection-state=established,related
  add chain=forward action=drop src-address=192.168.50.0/24 dst-address-list=redes-internas
  add chain=forward action=accept src-address=192.168.50.0/24 out-interface=ether1
  add chain=forward action=accept src-address=192.168.50.0/24 dst-address=192.168.1.50
certa: É bloqueado pela 2ª regra, e a 4ª nunca chega a ser lida
erradas:
  - É liberado pela 4ª regra
  - É liberado pela 3ª regra
  - Nenhuma regra se aplica, então passa
explicacao: O [[firewall]] lê de cima para baixo e para na **primeira regra que casa**. A 2ª casa (origem visitante, destino rede interna) e descarta. Uma exceção precisa ficar **acima** do bloqueio para valer. Ver [[rede-de-visitantes]].
revisar: [firewall, rede-de-visitantes]
```

```questao
tipo: ordem
pergunta: Coloque na ordem o que acontece quando o PC `192.168.1.20` abre um site na internet.
itens:
  - O PC monta o pacote para o IP do site e entrega ao gateway
  - O switch leva o quadro até a porta do roteador
  - O roteador troca o IP de origem pelo IP público (NAT)
  - O pacote atravessa a internet até o servidor do site
  - A resposta volta para o IP público e o roteador devolve ao PC
explicacao: O IP de destino nunca muda; o [[nat]] troca só a origem na saída e desfaz a troca na volta, usando a tabela de conexões. Ver [[gateway]] e [[nat]].
revisar: [nat, gateway]
```

```questao
tipo: escolha
pergunta: Você criou a rede de visitantes. Como **prova** que ela está isolada?
certa: Conecta um celular no Wi-Fi de visitantes e tenta abrir a impressora e o servidor (tem que falhar) e um site (tem que abrir)
erradas:
  - Confere se o nome do Wi-Fi aparece no celular
  - Confere se a senha do Wi-Fi é forte
  - Reinicia o roteador e vê se volta
explicacao: Configuração que não foi testada é suposição. O teste de verdade é tentar, de dentro da rede de visitantes, o que deveria estar bloqueado, com `Test-NetConnection` ou um app de rede no celular. Ver [[rede-de-visitantes]].
revisar: [rede-de-visitantes]
```
