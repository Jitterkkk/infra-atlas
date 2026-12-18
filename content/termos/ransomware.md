---
id: ransomware
titulo: Ransomware
tipo: termo
categoria: seguranca
nivel: basico
resumo: Programa malicioso que criptografa os arquivos (e muitas vezes rouba uma cópia antes) e cobra resgate. É a principal ameaça para empresas pequenas.
sinonimos: [sequestro de dados, vírus que criptografa, extorsão, dupla extorsão, ataque hacker, LEIA-ME, resgate, EDR, phishing]
tags: [ameacas, incidente, continuidade]
relacionados: [backup, rdp, firewall, iam-e-mfa, vpn, microsoft-365, servidor-de-arquivos, atualizacoes-de-servidor]
---

## O que é?

Ransomware criptografa os arquivos de computadores e servidores e deixa um bilhete pedindo pagamento (geralmente em criptomoeda) em troca da chave. Os grupos atuais também fazem **dupla extorsão**: copiam os dados antes e ameaçam publicar. Num escritório que guarda dados de clientes, isso também vira incidente de LGPD.

O ataque raramente é instantâneo. O invasor costuma passar **dias dentro da rede** em silêncio: procura senhas de administrador, localiza os backups e só então criptografa tudo, de preferência de madrugada ou num feriado.

> [!ANALOGIA]
> É um ladrão que entra na casa, **tranca todas as gavetas com cadeados dele** e deixa um bilhete: "pague para receber as chaves". Os mais espertos ainda **fotografam os documentos** antes, para ameaçar espalhar. E a primeira coisa que eles procuram é o **cofre reserva** (o backup), para você não ter alternativa a não ser pagar.

```camadas
titulo: Defesa em camadas (cada uma corta um caminho do ataque)
camadas:
  - nome: Pessoas
    itens: [Treinamento contra phishing, Simulações]
    nota: A maioria dos ataques começa num e-mail ou num link.
  - nome: Identidade
    itens: [MFA em tudo, Contas de admin separadas, Senhas únicas]
    nota: Senha vazada sem MFA é porta aberta.
  - nome: Perímetro
    itens: [Nenhuma porta aberta para dentro, Firewall com IPS, VPN com MFA]
    nota: RDP exposto na internet é uma das entradas mais comuns.
  - nome: Máquinas
    itens: [EDR com console central, Atualizações em dia, Sem software pirata]
    nota: O EDR percebe o comportamento (milhares de arquivos alterados por minuto) e isola a máquina.
  - nome: Dados
    itens: [Permissão mínima nas pastas, Backup offline ou imutável]
    nota: É a última camada. Quando todas as outras falham, é ela que salva.
rodape: Nenhuma camada sozinha resolve. O objetivo é obrigar o ataque a passar por **várias** delas.
```

## Como funciona?

As portas de entrada mais comuns:

| Entrada | Como acontece |
|---|---|
| **Phishing** | Anexo ou link num e-mail convincente ("boleto", "intimação", "nota fiscal") |
| **Acesso remoto exposto** | [[rdp]] com port forward na 3389, AnyDesk/TeamViewer sem senha forte |
| **Equipamento sem atualização** | Falha conhecida em VPN, firewall ou servidor que nunca recebeu patch ([[atualizacoes-de-servidor]]) |
| **Senha vazada sem MFA** | A senha de um site vazado é a mesma do e-mail ou da VPN |
| **Software pirata** | O "ativador" do Windows/Office já vem com o malware junto |

```cena
titulo: Um ataque pelo RDP exposto, do começo ao fim
equipamentos:
  - id: inv
    tipo: pessoa
    nome: Atacante
    pos: [0, 0]
  - id: net
    tipo: internet
    nome: Internet
    pos: [1, 0]
  - id: mdm
    tipo: modem
    nome: Modem da operadora
    linhas: [porta 3389 → .10]
    pos: [2, 0]
  - id: srv
    tipo: servidor
    nome: Servidor
    linhas: [192.168.1.10]
    pos: [3, 0]
  - id: hd
    tipo: disco
    nome: HD de backup
    linhas: [sempre ligado]
    pos: [3, 1]
cabos: [inv - net, net - mdm, mdm - srv, srv - hd]
passos:
  - texto: Robôs varrem a internet o dia inteiro procurando a porta **3389** aberta. O modem do escritório tem um redirecionamento antigo para o servidor ("para o sócio acessar de casa").
    envia: inv > net > mdm > srv
    rotulo: RDP 3389
    campos:
      Destino: 203.0.113.10:3389
      Redirecionado para: 192.168.1.10
  - texto: O robô testa milhares de senhas. A conta **administrador** tinha uma senha fraca. Ele entra.
    envia: inv > net > mdm > srv
    rotulo: Força bruta
    tipo: erro
    campos:
      Tentativas: milhares (evento 4625 no log)
      Resultado: login como administrador
  - texto: "Já dentro, e com calma, ele desliga o antivírus e apaga as cópias de sombra do Windows (`vssadmin delete shadows /all /quiet`), para não sobrar versão anterior."
    destaque: [srv]
  - texto: Antes de criptografar, ele copia os dados para fora. É o que permite a **dupla extorsão**.
    envia: srv > mdm > net > inv
    rotulo: Dados dos clientes
    tipo: erro
  - texto: Às 3h de um sábado, criptografa o servidor e o HD de backup, que estava conectado. Em cada pasta, um bilhete com instruções de pagamento.
    envia: srv > hd
    rotulo: Criptografa
    tipo: erro
    atualiza:
      srv: [criptografado ✘]
      hd: [criptografado ✘]
  - texto: "Com a porta fechada e o acesso remoto por [[vpn]] com MFA, o ataque teria parado no **primeiro passo**: não haveria nada escutando para o robô encontrar."
    envia: inv > net > mdm
    rotulo: RDP 3389
    tipo: erro
    bloqueado: true
    atualiza:
      mdm: [nenhuma porta aberta]
```

## Como age nos equipamentos?

- **Modem e firewall**: todo redirecionamento de porta (port forward, DMZ) é exposição. Um [[firewall]] com **IPS** bloqueia exploits conhecidos e IPs maliciosos; o ideal é **nenhuma porta aberta para dentro**.
- **Servidor de arquivos**: compartilhamento com "Todos: Controle total" deixa **qualquer** PC infectado criptografar tudo. Dê a cada grupo acesso só às pastas dele.
- **Estações**: antivírus gratuito, de marcas variadas e sem console, não mostra quem está protegido. Um **EDR** gerenciado (Defender para Empresas, SentinelOne, CrowdStrike e similares) detecta o comportamento, isola a máquina e avisa. Ligue a **proteção contra adulteração**, que impede o invasor de desligar o EDR.
- **Contas**: MFA em e-mail, VPN e acesso remoto ([[iam-e-mfa]]); contas de administrador separadas das de uso diário.
- **Backup**: credencial separada, cópia offline ou imutável ([[backup]]).

## Na prática

Procure exposição antes do atacante:

```powershell
# De FORA da rede (notebook no 4G do celular): a porta do RDP responde?
Test-NetConnection <ip-publico-do-cliente> -Port 3389       # TcpTestSucceeded : True = exposto

# No servidor: tentativas de login que falharam (muitas, de IPs desconhecidos = força bruta)
Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4625} -MaxEvents 20 |
  Format-Table TimeCreated, Message -Wrap

# Quem tem acesso a um compartilhamento
Get-SmbShareAccess -Name Dados
```

> [!SITUACAO]
> **"Os arquivos do servidor estão com uma extensão estranha e apareceu um LEIA-ME.txt em toda pasta."** É ransomware. A ordem importa:
>
> 1. **Isole, sem desligar**: tire o cabo de rede (ou desative a porta no [[switch]]) das máquinas afetadas e do servidor. Desligar apaga evidências da memória; só desligue se não houver como desconectar.
> 2. **Descubra a conta usada**: o **proprietário** dos arquivos criptografados e do LEIA-ME costuma ser a conta comprometida (`Get-Acl .\LEIA-ME.txt | Select-Object Owner`). Desative essa conta e troque as senhas de administrador **a partir de uma máquina limpa**.
> 3. **Proteja os backups**: não conecte o HD de backup em nada até ter certeza de que o ambiente está limpo.
> 4. **Avise o responsável e o gestor**. Pagar ou não é decisão do cliente, com apoio jurídico. Se houver dados pessoais envolvidos, a LGPD exige comunicar a ANPD e os titulares quando houver risco relevante.
> 5. **Feche a porta de entrada antes de restaurar**. Restaurar com o RDP ainda exposto é ser atacado de novo na semana seguinte.

## Problemas comuns

- **"O antivírus não pegou"**: com senha de administrador, o invasor desliga o antivírus. Use EDR com proteção contra adulteração e alertas num console.
- **"O backup também foi criptografado"**: estava conectado ou usava a mesma credencial que foi roubada.
- **"Pagamos e a chave não funcionou direito"**: acontece com frequência. E pagar não apaga a cópia que o atacante levou.
- **"Voltou uma semana depois"**: restauraram sem descobrir e fechar a porta de entrada.
- **Ativador pirata "inofensivo"**: é um dos jeitos mais baratos de colocar malware dentro de um escritório.
