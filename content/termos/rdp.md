---
id: rdp
titulo: RDP (Área de Trabalho Remota)
tipo: termo
categoria: servidores
nivel: basico
resumo: Acesso remoto gráfico a servidores e estações Windows. Porta 3389, nunca exposta direto na internet.
sinonimos: [Remote Desktop, Área de Trabalho Remota, mstsc, Terminal Server, RDS, RD Gateway]
tags: [acesso-remoto, windows]
relacionados: [ssh, tcp-udp-portas, vpn, nat, acessar-vm-na-nuvem, ransomware, windows-server, servidor]
---

## O que é?

O **RDP (Remote Desktop Protocol)** é o protocolo da Microsoft para acessar a área de trabalho de outra máquina Windows. Usa **TCP 3389** (e UDP 3389 para melhorar o desempenho).

O cliente no Windows é o **mstsc** ("Conexão de Área de Trabalho Remota").

> [!ANALOGIA]
> O RDP funciona como uma **câmera e um teclado remotos**. A tela do servidor vem até você como imagem, e o seu teclado e mouse vão até lá. Os programas **rodam no servidor**, não no seu PC. Por isso um RDP lento quase sempre é rede (a imagem demora para chegar) ou o servidor sem recurso.

## Como funciona?

1. O cliente conecta na porta 3389.
2. Com **NLA** (Network Level Authentication) ativo, você se autentica **antes** de a sessão abrir, o que protege o servidor.
3. O servidor envia a tela e recebe teclado/mouse. Também pode redirecionar área de transferência, impressoras e discos.

Num Windows comum, só 1 sessão por vez. Num **[[windows-server]]**, até 2 sessões administrativas; mais que isso exige licenças **RDS** (Remote Desktop Services).

```cena
titulo: O jeito certo (e o errado) de acessar um servidor por RDP
equipamentos:
  - id: nb
    tipo: notebook
    nome: Você (de fora)
    pos: [0, 0]
  - id: bot
    tipo: pessoa
    nome: Robôs da internet
    pos: [0, 1]
  - id: net
    tipo: internet
    nome: Internet
    pos: [1, 1]
  - id: fw
    tipo: firewall
    nome: Firewall / VPN
    linhas: [203.0.113.10]
    pos: [2, 0]
  - id: srv
    tipo: servidor
    nome: Servidor Windows
    linhas: [192.168.1.10, RDP 3389]
    pos: [3, 0]
cabos: [nb - net, bot - net, net - fw, nb = fw (VPN), fw - srv]
passos:
  - texto: O RDP do servidor **não** deve ficar aberto para a internet. Primeiro você conecta na [[vpn]]...
    envia: nb > fw
    rotulo: VPN
    campos:
      Autenticação: usuário + MFA
  - texto: "...e só então abre a Conexão de Área de Trabalho Remota para o **IP interno** (192.168.1.10), por dentro do túnel."
    envia: nb > fw > srv
    rotulo: RDP 3389
    campos:
      Destino: 192.168.1.10:3389
      Caminho: dentro da VPN
  - texto: A tela do servidor chega como imagem, e o seu teclado e mouse vão para lá. O que roda é o Windows do servidor.
    envia: srv > fw > nb
    rotulo: Tela
    tipo: resposta
  - texto: "O erro clássico: publicar a 3389 direto na internet (port forward). Em minutos aparecem **robôs** testando senhas sem parar. Basta uma senha fraca para o servidor virar porta de entrada de **ransomware**. Com o firewall fechado, eles batem e voltam."
    envia: bot > net > fw
    rotulo: "admin / 123456?"
    tipo: erro
    bloqueado: true
```

## Como age nos equipamentos?

- **Servidor Windows**: habilitado em *Configurações → Sistema → Área de Trabalho Remota* (ou `sysdm.cpl`). Usuários precisam estar no grupo **Remote Desktop Users** ou ser administradores.
- **[[firewall]]**: a porta 3389 precisa estar liberada **só** para a origem certa (rede de gerência, [[vpn]], bastion).
- **Nuvem**: VMs Windows na AWS/Azure. Ver [[acessar-vm-na-nuvem]].
- **RD Gateway**: publica o RDP com segurança via HTTPS (443), sem expor a 3389.

## Na prática

```powershell
mstsc /v:10.0.0.20                    # abre a conexão
mstsc /v:10.0.0.20 /admin             # sessão administrativa (console)
Test-NetConnection 10.0.0.20 -Port 3389

# Ver e derrubar sessões presas num servidor
query session /server:10.0.0.20
logoff 2 /server:10.0.0.20            # 2 = ID da sessão
```

Habilitar via PowerShell (no próprio servidor, como admin):

```powershell
Set-ItemProperty 'HKLM:\System\CurrentControlSet\Control\Terminal Server' -Name fDenyTSConnections -Value 0
Enable-NetFirewallRule -DisplayGroup "Remote Desktop"   # em Windows em português: "Área de Trabalho Remota"
```

> [!PERIGO]
> RDP exposto na internet (port forward da 3389) é a porta de entrada mais comum de ransomware. Acesse sempre por [[vpn]], RD Gateway ou bastion. Veja como esse ataque acontece, passo a passo, em [[ransomware]].

> [!SITUACAO]
> **"As suas credenciais não funcionaram"**, mas o usuário jura que a senha está certa (e entra normalmente no PC dele).
>
> Quase sempre é o **domínio**. O RDP tentou o usuário como conta **local** do servidor. Em *Mostrar opções* (ou na tela de senha, *Mais opções → Usar outra conta*), informe:
>
> - Conta do domínio: `EMPRESA\joao.silva` ou `joao.silva@empresa.local`
> - Conta local do servidor: `.\administrador`
>
> Se mesmo assim falhar, veja se o usuário está no grupo **Usuários da Área de Trabalho Remota** do servidor.

## Problemas comuns

- **Erro de "CredSSP / correção de oráculo de criptografia"**: cliente e servidor com atualizações de segurança diferentes. Atualize o servidor.
- **"Número máximo de conexões"**: sessões desconectadas presas. Use `query session` e `logoff`.
- **Tela preta ao conectar**: espere um pouco, ou tente `Ctrl+Alt+End` e "Sair". Às vezes é driver de vídeo ou perfil.
- **Timeout**: [[firewall]] do Windows, [[security-group]] ou rota. O teste de porta diz se chega.
- **Licença RDS expirou** (período de cortesia de 120 dias): só conecta com `/admin`.
