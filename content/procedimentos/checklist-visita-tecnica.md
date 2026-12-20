---
id: checklist-visita-tecnica
titulo: Checklist da visita técnica
tipo: procedimento
categoria: gestao
nivel: basico
resumo: O que conferir no local antes de fechar uma proposta. Sistemas, estações, e-mail, acesso remoto, discos, rede, energia, internet e Wi-Fi.
sinonimos: [vistoria, visita técnica, levantamento em campo, site survey, pontos a confirmar, compatibilidade Windows 11, TPM, licença pirata, KMS]
tags: [gestao, cliente-novo, campo]
relacionados: [diagnostico-cliente-novo, primeiros-socorros-cliente-novo, rack-e-cabeamento, wi-fi, microsoft-365, raid, idrac-ilo]
---

## Quando usar

Depois do diagnóstico inicial feito com fotos e informações do cliente, e antes das cotações finais. Num escritório de uns 15 usuários, leva cerca de 2 horas.

## Antes de começar

**Leve**: notebook com porta de rede e um cabo, testador de cabo, celular com 4G (para testar o cliente "de fora"), um app de análise de Wi-Fi (ou só o `netsh`), etiquetas e caneta, lanterna, e a câmera do celular para fotografar tudo (inclusive etiquetas e números de série).

**Combine**: quem do cliente acompanha, e acesso ao servidor, ao rack e ao quadro de energia.

## Passo a passo

### 1. Sistemas e servidor (pode mudar o projeto inteiro)

Existe algum sistema (jurídico, contábil, ERP) instalado no servidor, com **banco de dados local**? Se sim, e o fornecedor não tiver versão em nuvem, o servidor não pode simplesmente ser aposentado: o caminho vira híbrido ([[microsoft-365]] para arquivos e e-mail, e um servidor pequeno só para o sistema).

```powershell
Get-Service | Where-Object { $_.DisplayName -match 'SQL|Firebird|Postgre|MySQL' } |
  Format-Table Name, Status, DisplayName                     # serviços de banco de dados
Get-Package | Sort-Object Name | Format-Table Name, Version   # programas instalados
```

Confira também o estado dos discos e do [[raid|RAID]] (pela [[idrac-ilo|iDRAC/iLO]]), e se o HD de backup **restaura de verdade** (ver [[primeiros-socorros-cliente-novo]]).

### 2. Estações

- **Versão do Windows** de cada uma. O Windows 10 está sem suporte desde 14/10/2025.
- **Aceita Windows 11?** Precisa de TPM 2.0, Secure Boot e processador da lista suportada (o app *Verificação de Integridade do PC* responde de uma vez).
- **Licença**: o canal de ativação entrega ativador pirata.

```powershell
Get-ComputerInfo -Property OsName, OsVersion, CsModel
(Get-CimInstance -Namespace root\cimv2\Security\MicrosoftTpm -ClassName Win32_Tpm).SpecVersion   # começa com 2.0?
Confirm-SecureBootUEFI                                  # True = Secure Boot ligado (como administrador)
slmgr /dli                                              # canal da licença do Windows
```

> [!DICA]
> No `slmgr /dli`, canal **VOLUME_KMSCLIENT** numa empresa pequena, que não tem servidor KMS próprio, quase sempre significa **ativador pirata**. Anote a máquina no inventário de licenças.

### 3. E-mail

Onde está hoje (provedor e domínio)? Ele entra na migração.

```powershell
Resolve-DnsName empresa.com.br -Type MX     # quem recebe os e-mails do domínio
```

`*.mail.protection.outlook.com` é Microsoft 365, `*.google.com` é Google Workspace, e qualquer outro costuma ser uma hospedagem.

### 4. Acesso remoto em uso

Pergunte e confira: RDP exposto, AnyDesk, TeamViewer? Quem usa e para quê?

```powershell
Get-Process | Where-Object { $_.ProcessName -match 'AnyDesk|TeamViewer|rustdesk' }
Test-NetConnection <ip-publico-do-cliente> -Port 3389     # do 4G do celular, de fora da rede
```

Olhe também a lista de redirecionamentos de porta no modem.

### 5. Rede

- **Switch**: modelo, estado, se é gerenciável, quantas portas estão em uso (conte as luzes de link).
- **Pontos ativos de fato**: isso dimensiona o patch panel e o switch.
- **Identificação**: os cabos têm etiqueta? Fotografe o armário de frente e por dentro ([[rack-e-cabeamento]]).
- **Inventário pela rede**: com o notebook ligado no switch, varra a faixa com um scanner (Advanced IP Scanner, Angry IP Scanner ou `nmap -sn 192.168.1.0/24`). Anote IP, nome, [[endereco-mac]] e portas abertas de cada um: 9100 é impressora, 3389 e 445 é Windows ([[tcp-udp-portas]]).
- **LEDs do switch**: todos piscando juntos, rápido e sem parar, com pouca gente usando é **loop** (tempestade de broadcast). Procure um cabo com as duas pontas no mesmo switch ou dois cabos entre os mesmos dois switches ([[switch]]).

### 6. Local do rack e energia

- Onde o rack ficaria: com tranca, ventilação e temperatura razoável, de preferência onde o cabeamento já chega (evita refazer cabos).
- **Tomada em circuito dedicado e com aterramento**. Peça para um eletricista confirmar; não teste no improviso.
- Nobreak atual: modelo, potência em VA e W, idade da bateria ([[nobreak]]).
- **O que está ligado no nobreak**: siga cada cabo de força. Switch, roteador, ONU/modem e servidor têm que estar nele (senão a internet cai na primeira piscada de luz), e a **impressora laser não** (o pico ao aquecer desarma o nobreak). Leia a carga no visor e, com o cliente avisado, teste desligando o disjuntor.

### 7. Internet

- Contratos atuais: velocidade, IP fixo ou não, quem é o titular.
- **Viabilidade de um segundo link** de outra operadora, de preferência chegando por **outro caminho físico** (outro poste, outra rua). Consulte as operadoras pelo endereço ([[failover-de-internet]]).

### 8. Wi-Fi

Ande com o notebook ou o celular por todas as salas e também **do lado de fora** (estacionamento, corredor), anotando o sinal. Marque onde os APs poderiam ficar: no teto, no centro das áreas de uso, onde dá para levar um cabo ([[wi-fi]]).

```powershell
netsh wlan show interfaces     # repita em cada sala: sinal, canal e velocidade
```

## Checklist

- [ ] Sistema com banco de dados no servidor? Qual, e tem versão em nuvem?
- [ ] Versão do Windows e compatibilidade com Windows 11 de cada estação
- [ ] Situação das licenças (canal de ativação)
- [ ] Onde está o e-mail hoje (MX)
- [ ] Acesso remoto em uso e portas abertas para a internet
- [ ] Estado dos discos e do RAID, e teste do HD de backup
- [ ] Estado do switch e número de pontos ativos (e nenhum loop)
- [ ] Varredura da rede: IP, nome, MAC e portas de cada equipamento
- [ ] Switch, roteador, ONU e servidor no nobreak; impressora laser fora; teste de queda feito
- [ ] Local do rack: tranca, ventilação, circuito dedicado e aterramento
- [ ] Viabilidade de segundo link por outra operadora e outra rota
- [ ] Mapa de sinal Wi-Fi, inclusive do lado de fora
- [ ] Fotos de tudo, com etiquetas e números de série

## Se der errado

- **O cliente não sabe dizer como o sistema funciona**: ligue para o fornecedor do sistema e pergunte se o banco fica no servidor e se existe versão em nuvem.
- **Sem acesso ao servidor no dia**: reagende. Não feche proposta de servidor ou nuvem sem essa resposta.
- **Ninguém sabe a senha do modem**: reset de fábrica só em janela combinada e com os dados de conexão (PPPoE) em mãos. Peça para a operadora.
- **Não existe tomada aterrada no local do rack**: inclua o serviço de elétrica na proposta. É pré-requisito, não opcional.
