---
id: acessar-vm-na-nuvem
titulo: Acessar uma VM na nuvem (SSH ou RDP)
tipo: procedimento
categoria: nuvem
nivel: intermediario
resumo: Conectar numa máquina virtual Linux (SSH com chave) ou Windows (RDP) na AWS ou Azure, e o que verificar quando não conecta.
sinonimos: [acessar ec2, conectar ec2, ssh aws, rdp azure, chave pem, bastion, session manager, azure bastion]
tags: [nuvem, acesso, ssh, rdp]
relacionados: [ssh, rdp, security-group, vpc, acessar-console-nuvem, iam-e-mfa]
---

## Quando usar

- Suporte em servidor hospedado na AWS ou Azure.
- Instalar o agente do [[zabbix]], aplicar atualização, verificar serviço.

## Antes de começar

- Acesso ao console: [[acessar-console-nuvem]].
- Identifique a VM: nome, ID, **IP privado** e se tem **IP público**.
- Descubra o caminho de acesso previsto para aquele ambiente (fica na página do cliente):
  - IP público + porta liberada só para o seu IP
  - [[vpn]] + IP privado
  - Bastion (jump host)
  - AWS Systems Manager (Session Manager) / Azure Bastion: acesso pelo navegador, **sem abrir porta**
- Chave `.pem` (Linux) ou credencial de administrador (Windows) no cofre.

## Passo a passo

### Linux por SSH

1. Usuário padrão depende da imagem: Amazon Linux `ec2-user`, Ubuntu `ubuntu`, Debian `admin`, Azure: o usuário definido na criação.
2. A chave precisa ter permissão restrita:

```bash
chmod 400 cliente-x.pem
```

```powershell
# Windows: deixa só o seu usuário lendo a chave
icacls .\cliente-x.pem /inheritance:r /grant:r "$($env:USERNAME):(R)"
```

3. Conecte:

```bash
ssh -i cliente-x.pem ubuntu@<ip>
# via bastion
ssh -i cliente-x.pem -J ubuntu@<ip-bastion> ubuntu@<ip-privado>
```

### Windows por RDP

1. AWS: no console da instância → **Connect** → **RDP client** → *Get password* (usa a chave `.pem` para descriptografar a senha de Administrator). Azure: credencial definida na criação.
2. Conecte: `mstsc /v:<ip>`.

### Sem abrir porta nenhuma

- **AWS Session Manager**: console da EC2 → **Connect** → aba **Session Manager**. Exige o agente SSM e a role certa na instância.
- **Azure Bastion**: na VM → **Conectar** → **Bastion**.

## Checklist

- [ ] Conferi conta, região e a VM certa (nome e ID)
- [ ] A VM está ligada (*running*)
- [ ] Caminho de acesso: IP público, VPN, bastion ou Session Manager
- [ ] [[security-group]]/NSG libera a porta (22 ou 3389) **só** para a minha origem
- [ ] Conectei e confirmei o hostname
- [ ] Removi qualquer liberação temporária de porta ao terminar

## Se der errado

Siga nesta ordem:

1. **VM ligada?** Status *running* e *2/2 checks* (AWS).
2. **Tem caminho de rede?** IP público existe? Está numa sub-rede pública com rota para o Internet Gateway ([[vpc]])? Ou você está na VPN?
3. **[[security-group]] / NSG** libera a porta para o **seu IP público atual** (`curl ifconfig.me`)?
4. **Porta responde?** `Test-NetConnection <ip> -Port 22` (ou 3389).
5. **Autenticação**: usuário certo para a imagem? Chave certa? Permissão da chave?
6. **Firewall dentro da VM** ou serviço SSH/RDP parado: use o console serial (AWS *EC2 Serial Console*, Azure *Serial console*) ou Session Manager.
