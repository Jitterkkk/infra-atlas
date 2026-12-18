---
id: servidor-fora-do-ar
titulo: Servidor fora do ar (não responde)
tipo: procedimento
categoria: servidores
nivel: intermediario
resumo: 'Roteiro para quando um servidor some: separar servidor de serviço, chegar na tela dele pelo console ou pela iDRAC, voltar com segurança e descobrir a causa.'
sinonimos: [servidor caiu, servidor fora, servidor não responde, servidor travado, servidor desligado, host unreachable, unavailable by ICMP ping, tela azul, kernel panic, servidor não liga, servidor não volta]
tags: [servidores, troubleshooting, incidente]
relacionados: [servidor, idrac-ilo, servicos-do-sistema, logs-do-sistema, virtualizacao, tratar-alerta-zabbix, diagnostico-sem-internet, nobreak]
---

## Quando usar

- O [[zabbix]] avisa que o servidor está sem resposta ("Unavailable by ICMP ping").
- Os usuários dizem que **tudo** que depende daquele servidor parou.

## Antes de começar

- Acesso à rede do cliente ([[vpn]]) e, se possível, ao console do hypervisor e ao IP da [[idrac-ilo]] (na página do cliente).
- O contato do cliente, para avisar e para pedir autorização antes de reiniciar.
- Reconheça (ack) o alerta no Zabbix: os outros saberão que você está olhando ([[tratar-alerta-zabbix]]).

## Passo a passo

**Mapa rápido**: responda e veja aonde chega. Cada etapa está detalhada logo abaixo.

```fluxo
titulo: Servidor sem resposta, por onde começar?
nos:
  varios:
    pergunta: Só esse servidor sumiu, ou vários (ou o cliente inteiro)?
    icone: monitor
    opcoes:
      - Vários servidores ou o cliente todo -> antes
      - Várias VMs do mesmo host -> host
      - Só esse servidor -> ping
  antes:
    fim: 'O problema está **antes do servidor**: link, firewall, switch, energia ou o [[zabbix-proxy]]. Siga [[diagnostico-sem-internet]].'
    tipo: alerta
    icone: internet
  host:
    fim: 'O problema é o **host de [[virtualizacao]]**. Entre no console do hypervisor ou na iDRAC do host e siga este roteiro olhando o host, não a VM.'
    tipo: alerta
    icone: vm
  ping:
    pergunta: Ele responde ao ping e ao RDP (ou SSH)?
    icone: servidor
    dica: '`ping 192.168.1.13` e `Test-NetConnection 192.168.1.13 -Port 3389`, de uma máquina na mesma rede.'
    opcoes:
      - Sim, só o sistema não abre -> servico
      - Não, nada responde -> tela
  servico:
    fim: 'O servidor está no ar; quem parou foi um **serviço**. Teste a porta dele (`Test-NetConnection 192.168.1.13 -Port 1433`) e siga [[servicos-do-sistema]].'
    tipo: info
    icone: servidor
  tela:
    pergunta: O que aparece na tela? (console do hypervisor, ou console virtual da iDRAC/iLO)
    icone: monitor
    opcoes:
      - Desligado -> desligado
      - Trabalhando nas atualizações -> atualizando
      - Tela azul ou kernel panic -> azul
      - Tela de login normal -> semrede
      - Congelado, nem o teclado responde -> travado
      - No boot device / disco não encontrado -> disco
  desligado:
    fim: 'Veja o **log de hardware** da iDRAC (fonte? falta de energia?) e o [[nobreak]]. Ligue pela iDRAC e acompanhe o boot inteiro pelo console.'
    tipo: alerta
    icone: energia
  atualizando:
    fim: '**Espere.** Desligar no meio da atualização pode deixar o Windows sem iniciar. Avise o cliente da previsão e acompanhe pelo console.'
    tipo: info
    icone: monitor
  azul:
    fim: '**Fotografe a tela e anote o código.** Reinicie com autorização do cliente e depois ache a causa (evento 1001 e log da iDRAC: memória, disco, driver). Ver [[logs-do-sistema]].'
    tipo: erro
    icone: monitor
  semrede:
    fim: 'O sistema está de pé, mas **sem rede**. Entre pelo console e confira `ipconfig` / `ip a`, o link da placa e o firewall local.'
    tipo: info
    icone: switch
  travado:
    fim: 'Reinicie **com autorização** pela iDRAC (*Power Cycle*) ou pelo hypervisor. Depois ache a causa nos logs antes de encerrar o chamado.'
    tipo: alerta
    icone: servidor
  disco:
    fim: '**Não fique reiniciando.** Veja a controladora e os discos na iDRAC: pode ser falha no [[raid]]. Cada reinício pode piorar.'
    tipo: erro
    icone: disco
```


1. **Só ele ou vários?**
   - Vários servidores ou o cliente inteiro sumiram → o problema está antes: link, firewall, switch, energia, [[zabbix-proxy]]. Siga [[diagnostico-sem-internet]].
   - Várias VMs do **mesmo host** sumiram → o problema é o host de [[virtualizacao]].
   - Só esse servidor → continue.
2. **Servidor ou serviço?** De uma máquina na mesma rede:
   ```powershell
   ping 192.168.1.13
   Test-NetConnection 192.168.1.13 -Port 3389     # RDP (no Linux, porta 22)
   Test-NetConnection 192.168.1.13 -Port 1433     # a porta do serviço que parou
   ```
   - **Ping e RDP respondem, só o serviço não** → o servidor está no ar; o problema é o serviço: [[servicos-do-sistema]].
   - **Nada responde** → continue.
3. **Veja a tela do servidor**
   - **VM**: no console do hypervisor (vSphere, Proxmox, Hyper-V). A VM está ligada? O que aparece na tela?
   - **Físico**: na iDRAC/iLO. Estado de energia, **console virtual** e o **log de hardware** (SEL / Lifecycle log): fonte, memória, disco, temperatura.
4. **Leia o que a tela mostra**

| Na tela | Provável causa | O que fazer |
|---|---|---|
| Desligado | Energia, fonte, alguém desligou | Ver [[nobreak]] e log da iDRAC; ligar |
| "Trabalhando nas atualizações" | Atualização demorada | **Esperar**, não desligar |
| Tela azul / kernel panic | Driver, memória, disco | Anotar o código, reiniciar com autorização |
| Tela de login normal, mas sem rede | IP mudou, placa desconectada, firewall | Entrar pelo console e conferir `ipconfig` / `ip a` |
| Congelado, sem reação ao teclado | Travamento | Reiniciar com autorização |
| "No boot device" / disco não encontrado | [[raid]] com falha, disco do sistema | **Não insistir**: ver a controladora na iDRAC |

5. **Reinicie só com autorização** do cliente (ou conforme o contrato), pelo hypervisor ou pela iDRAC (*Power Cycle* / *Reset*). Avise antes que ele vai voltar em alguns minutos.
6. **Acompanhe o boot inteiro pelo console.** Erro no caminho? Fotografe a tela.
7. **Confira que voltou**: ping, RDP/SSH, serviços automáticos rodando, sistema abrindo para um usuário, Zabbix sem alerta.
   ```powershell
   Get-CimInstance Win32_Service -Filter "StartMode='Auto' AND State<>'Running'" | Select-Object Name, DisplayName
   ```
8. **Descubra a causa** antes de encerrar (senão volta):
   ```powershell
   # Reinício pedido (1074), queda (41, 6008), tela azul (1001)
   Get-WinEvent -FilterHashtable @{LogName='System'; Id=1074,41,6008,1001} -MaxEvents 10 | Format-List TimeCreated, Id, Message
   ```
   ```bash
   journalctl -p err -b -1        # erros do boot anterior (antes de cair)
   last -x reboot shutdown | head
   ```
   E o log de hardware da iDRAC. Detalhes em [[logs-do-sistema]].
9. **Comunique e registre**: horário em que caiu, horário em que voltou, causa (ou "em investigação") e o que vai ser feito para não repetir.

## Checklist

- [ ] Alerta reconhecido no Zabbix
- [ ] Confirmado que é só esse servidor (não link, não host, não energia geral)
- [ ] Separado servidor de serviço (ping, RDP, porta)
- [ ] Tela vista pelo console ou iDRAC
- [ ] Autorização para reiniciar
- [ ] Boot acompanhado pelo console
- [ ] Serviços e sistema conferidos, com um usuário
- [ ] Causa investigada nos logs e no log de hardware
- [ ] Cliente avisado da queda, da volta e da causa
- [ ] Chamado registrado

## Se der errado

- **Nem a iDRAC responde**: servidor sem energia (disjuntor, nobreak, fontes) ou a rede de gerência caiu. Alguém precisa ir ao local; peça ao cliente para olhar os LEDs e o nobreak.
- **Volta e cai de novo**: não fique reiniciando. Leia o log de hardware e os eventos. Superaquecimento, memória com defeito e fonte ruim derrubam o servidor em ciclo.
- **Não acha o disco de boot**: pare. Veja o estado do RAID na iDRAC; reiniciar várias vezes ou "recriar" o RAID pode apagar tudo. Escale.
- **Tela azul a cada boot**: tente o boot em modo de segurança ou volte o snapshot (se VM). Se começou depois de uma atualização ou driver novo, desfazer a mudança costuma resolver.
- **Sem acesso ao console e sem iDRAC configurada**: registre como risco e inclua a configuração da iDRAC na próxima visita.
