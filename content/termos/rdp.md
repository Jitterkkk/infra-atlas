---
id: rdp
titulo: RDP (Área de Trabalho Remota)
tipo: termo
categoria: servidores
nivel: basico
resumo: Acesso remoto gráfico a servidores e estações Windows. Porta 3389, nunca exposta direto na internet.
sinonimos: [Remote Desktop, Área de Trabalho Remota, mstsc, Terminal Server, RDS, RD Gateway]
tags: [acesso-remoto, windows]
relacionados: [ssh, tcp-udp-portas, vpn, nat, acessar-vm-na-nuvem]
---

## O que é?

O **RDP (Remote Desktop Protocol)** é o protocolo da Microsoft para acessar a área de trabalho de outra máquina Windows. Usa **TCP 3389** (e UDP 3389 para melhorar o desempenho).

O cliente no Windows é o **mstsc** ("Conexão de Área de Trabalho Remota").

## Como funciona?

1. O cliente conecta na porta 3389.
2. Com **NLA** (Network Level Authentication) ativo, você se autentica **antes** de a sessão abrir, o que protege o servidor.
3. O servidor envia a tela e recebe teclado/mouse. Também pode redirecionar área de transferência, impressoras e discos.

Num Windows comum, só 1 sessão por vez. Num **Windows Server**, até 2 sessões administrativas; mais que isso exige licenças **RDS** (Remote Desktop Services).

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
> RDP exposto na internet (port forward da 3389) é a porta de entrada mais comum de ransomware. Acesse sempre por [[vpn]], RD Gateway ou bastion.

## Problemas comuns

- **Erro de "CredSSP / correção de oráculo de criptografia"**: cliente e servidor com atualizações de segurança diferentes. Atualize o servidor.
- **"Número máximo de conexões"**: sessões desconectadas presas. Use `query session` e `logoff`.
- **Tela preta ao conectar**: espere um pouco, ou tente `Ctrl+Alt+End` e "Sair". Às vezes é driver de vídeo ou perfil.
- **Timeout**: [[firewall]] do Windows, [[security-group]] ou rota. O teste de porta diz se chega.
- **Licença RDS expirou** (período de cortesia de 120 dias): só conecta com `/admin`.
