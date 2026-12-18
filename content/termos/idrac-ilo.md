---
id: idrac-ilo
titulo: iDRAC, iLO e IPMI (gerência fora de banda)
tipo: termo
categoria: servidores
nivel: intermediario
resumo: Um "computadorzinho" dentro do servidor, com rede e IP próprios, que deixa ligar, desligar e ver a tela do servidor à distância mesmo com o sistema travado ou desligado.
sinonimos: [iDRAC, iLO, IPMI, BMC, XClarity, XCC, IMM, gerência fora de banda, out-of-band, OOB, console virtual, KVM remoto, mídia virtual, virtual media, Redfish, racadm, ipmitool, SEL, Lifecycle log, service tag, porta de gerência]
tags: [servidores, hardware, acesso-remoto]
relacionados: [servidor, raid, rdp, ssh, vlan, vpn, servidor-fora-do-ar, zabbix]
---

## O que é?

Servidor de verdade tem, na placa-mãe, um **segundo computador minúsculo** chamado **BMC** (*Baseboard Management Controller*). Ele tem **porta de rede e IP próprios** e funciona **sempre que o servidor estiver na tomada**, mesmo desligado, travado ou sem sistema instalado.

Cada fabricante dá um nome para ele:

| Fabricante | Nome | Acesso |
|---|---|---|
| Dell | **iDRAC** | Navegador (HTTPS), `racadm`, Redfish |
| HPE | **iLO** | Navegador (HTTPS), Redfish |
| Lenovo | **XClarity Controller (XCC)** | Navegador (HTTPS), Redfish |
| Supermicro e genéricos | **IPMI** | Navegador, `ipmitool` |

Isso se chama **gerência fora de banda** (*out-of-band*): você chega no servidor **por fora** do sistema operacional. [[rdp]] e [[ssh]] são "dentro da banda": dependem do Windows ou do Linux funcionando.

O que dá para fazer pela iDRAC/iLO:

- **Console virtual**: ver a tela do servidor e usar teclado e mouse, como se estivesse na frente dele (inclusive a tela azul, a BIOS e a instalação do sistema).
- **Ligar, desligar, reiniciar à força** (*power cycle*).
- **Mídia virtual**: "colocar" um ISO no servidor pela rede para instalar ou recuperar o sistema.
- **Sensores e logs de hardware**: temperatura, ventoinhas, fontes, memória, discos e [[raid]].
- **Alertas** por e-mail ou SNMP, e dados para o [[zabbix]].

> [!ANALOGIA]
> É o **interfone com câmera e a chave reserva do porteiro**. Se o morador (o sistema operacional) desmaiou lá dentro, não adianta ligar no celular dele (RDP) nem bater na porta (ping). Mas o porteiro tem câmera para ver o que está acontecendo e a chave para abrir, e ele **não depende do morador estar acordado**. Só depende de o prédio ter energia.

```camadas
titulo: Os níveis de acesso a um servidor, do mais cômodo ao último recurso
camadas:
  - nome: RDP / SSH / PowerShell remoto
    itens: [porta 3389, porta 22, porta 5985]
    nota: O dia a dia. Precisa do sistema operacional e da rede dele funcionando.
  - nome: Console do hypervisor (quando é VM)
    itens: [vSphere, Proxmox, Hyper-V Manager]
    nota: Mostra a tela da VM mesmo se o Windows dela travou.
  - nome: iDRAC / iLO (servidor físico)
    itens: [console virtual, ligar e desligar, logs de hardware]
    nota: Funciona com o sistema travado, desligado ou sem sistema. Precisa só de energia e do cabo da porta de gerência.
  - nome: Presencial
    itens: [monitor e teclado no servidor, botão de energia]
    nota: Quando nem a iDRAC responde. Alguém tem que ir até o cliente.
```

## Como funciona?

A porta de gerência fica na traseira do servidor, separada das placas de rede normais (às vezes marcada com uma chave inglesa ou "iDRAC"). Ela é ligada numa **rede de gerência**, idealmente uma [[vlan]] separada que só a TI alcança.

```cena
titulo: O servidor travou e o RDP não responde
equipamentos:
  - id: nb
    tipo: notebook
    nome: Você (suporte)
    pos: [0, 0.5]
  - id: fw
    tipo: firewall
    nome: Firewall / VPN
    pos: [1, 0.5]
  - id: so
    tipo: servidor
    nome: Windows do SRV-AD01
    linhas: [192.168.1.10, travado]
    pos: [2.5, 0]
  - id: bmc
    tipo: monitor
    nome: iDRAC do SRV-AD01
    linhas: [192.168.99.10, VLAN de gerência]
    pos: [2.5, 1]
cabos: [nb = fw (VPN), fw - so, fw - bmc (VLAN 99)]
areas:
  - nome: Mesmo servidor físico
    itens: [so, bmc]
    cor: roxo
passos:
  - texto: O Zabbix avisa que o SRV-AD01 parou de responder. Você testa o ping no IP do Windows. Nada.
    envia: nb > fw > so
    rotulo: Ping .10
    tipo: erro
    bloqueado: true
  - texto: O RDP também não conecta. Pelos meios normais não há como saber se o servidor está desligado, travado ou sem rede.
    envia: nb > fw > so
    rotulo: RDP 3389
    tipo: erro
    bloqueado: true
  - texto: "Você abre no navegador o IP da **iDRAC**, que fica em outra rede e funciona independente do Windows. Ela responde."
    envia: nb > fw > bmc
    rotulo: HTTPS 443
    campos:
      Destino: 192.168.99.10 (iDRAC)
      Depende do Windows?: não
  - texto: "No **console virtual** aparece a tela do servidor: **tela azul**, parado. Você anota o código do erro (vai ajudar a achar a causa depois) e confere nos logs de hardware da iDRAC se houve erro de memória ou disco."
    envia: bmc > fw > nb
    rotulo: Imagem da tela
    tipo: resposta
  - texto: "Com autorização, você manda **Power Cycle** pela iDRAC. O servidor reinicia, você acompanha o boot inteiro pelo console e o Windows volta."
    envia: bmc > so
    rotulo: Reiniciar
    atualiza:
      so: [192.168.1.10, no ar de novo]
  - texto: "O RDP volta a funcionar. Agora é investigar a causa da tela azul nos [[logs-do-sistema]] (evento 1001)."
    envia: nb > fw > so
    rotulo: RDP 3389
    tipo: resposta
```

## Como age nos equipamentos?

- **No [[switch]]**: a porta de gerência vai numa porta de acesso da VLAN de gerência, nunca na mesma rede dos usuários.
- **No [[firewall]] e na [[vpn]]**: só a equipe de TI chega na rede de gerência. **Nunca** publique a iDRAC/iLO na internet: já houve várias falhas graves nessas interfaces.
- **No [[zabbix]]**: dá para monitorar o hardware pela iDRAC/iLO via **SNMP** ou **Redfish** (fontes, temperatura, discos, RAID), mesmo com o sistema caído.
- **Senha de fábrica**: troque na instalação e guarde no cofre de senhas. Nos modelos novos ela vem numa etiqueta no próprio servidor; nos antigos era uma senha padrão conhecida por todo mundo.


**Onde fica a porta da iDRAC/iLO?** Na traseira, separada das placas de rede do sistema:

```hardware
titulo: A porta de gerência na traseira do servidor
vista: traseira
destaque: [idrac]
tour: [idrac, rede, fontes, usb, video, slots]
notas:
  idrac: 'No exemplo desta página ela tem o IP `192.168.99.10`, na rede de gerência. As placas de rede ao lado são do Windows (`192.168.1.10`): se o Windows travar, só esta porta continua respondendo.'
  fontes: 'Na iDRAC/iLO você vê o estado de cada fonte. Uma fonte sem energia aparece como alerta, mesmo com o servidor funcionando pela outra.'
```

## Na prática

```bash
# ipmitool (servidores com IPMI, ou iDRAC/iLO com IPMI ligado). -a pede a senha sem deixá-la no histórico
ipmitool -I lanplus -H 192.168.99.10 -U <usuario> -a chassis power status
ipmitool -I lanplus -H 192.168.99.10 -U <usuario> -a sel list          # log de eventos de hardware
ipmitool -I lanplus -H 192.168.99.10 -U <usuario> -a sdr type Temperature
```

```texto
Dell racadm (no próprio servidor ou remoto com -r <ip> -u <usuario>)
racadm getsysinfo                 # modelo, service tag, versão da iDRAC
racadm getsel                     # log de eventos do sistema (hardware)
racadm serveraction powerstatus
racadm serveraction powercycle    # reinicia à força: só com autorização
```

> [!SITUACAO]
> **"O servidor do cliente não responde e ninguém sabe o IP da iDRAC."** É muito comum: a iDRAC nunca foi configurada.
>
> 1. **No curto prazo**, alguém precisa ir ao local (ou o cliente olha a tela e os LEDs).
> 2. **Na visita**, configure: ao ligar o servidor Dell, aperte **F2 → iDRAC Settings → Network**. Na HPE, **F9 → System Utilities → iLO**. Ponha IP fixo da rede de gerência, troque a senha, cadastre os alertas.
> 3. **Descobrir sem ir ao local**: se a iDRAC já tem IP mas ninguém anotou, ela aparece na tabela [[arp]] do switch ou no DHCP com MAC do fabricante; no Windows do próprio servidor, `racadm getniccfg` mostra o IP.
> 4. **Documente** na página do cliente: IP da iDRAC, *service tag* e onde está a senha no cofre.
>
> A iDRAC configurada transforma "preciso mandar alguém até lá" em "resolvi em 5 minutos daqui".

## Problemas comuns

- **Nunca configurada**: o recurso mais útil do servidor, sem uso. Inclua no [[servidor-windows-novo]] e na visita técnica.
- **Exposta na internet**: risco altíssimo. Feche no firewall e use VPN.
- **Console virtual não abre**: versões antigas usam Java; atualize o firmware da iDRAC/iLO para o console em HTML5.
- **Licença limitada**: algumas licenças básicas (iDRAC Basic, iLO Standard) não têm console virtual completo. Veja a licença na própria interface.
- **Hora errada na iDRAC**: os logs de hardware ficam com horário que não bate. Configure NTP nela também.
