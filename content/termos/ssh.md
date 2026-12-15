---
id: ssh
titulo: SSH
tipo: termo
categoria: servidores
nivel: basico
resumo: Acesso remoto seguro por terminal a servidores Linux, roteadores e switches. Também faz túneis e transfere arquivos.
sinonimos: [Secure Shell, OpenSSH, PuTTY, chave SSH, scp, sftp, túnel SSH, bastion, jump host]
tags: [acesso-remoto, linux, cli]
relacionados: [rdp, tcp-udp-portas, cisco-ios, mikrotik-routeros, acessar-vm-na-nuvem]
---

## O que é?

O **SSH (Secure Shell)** abre um terminal remoto criptografado, por padrão na porta **TCP 22**. É como se você estivesse com teclado e tela no equipamento.

Serve para:

- administrar servidores Linux
- acessar [[roteador]]es e [[switch]]es ([[cisco-ios]], [[mikrotik-routeros]])
- copiar arquivos (`scp`, `sftp`)
- criar **túneis** para chegar em serviços internos

O Windows 10/11 já tem cliente SSH nativo (`ssh` no PowerShell). PuTTY e MobaXterm são alternativas gráficas.

## Como funciona?

1. O cliente conecta na porta 22 e recebe a **chave do servidor** (host key). Na primeira vez você confirma; depois o cliente lembra dela e avisa se mudar.
2. Os dois combinam a criptografia.
3. Você se autentica com **senha** ou, melhor, com **chave**:
   - **Chave privada**: fica com você (nunca compartilhe)
   - **Chave pública**: vai para o servidor, em `~/.ssh/authorized_keys`

## Como age nos equipamentos?

- **Linux**: serviço `sshd`, configurado em `/etc/ssh/sshd_config`.
- **Cisco / MikroTik**: SSH habilitado no equipamento, usuário local ou via RADIUS/TACACS.
- **Nuvem**: VMs Linux normalmente só aceitam **chave** (arquivo `.pem`). Veja [[acessar-vm-na-nuvem]].
- **Bastion (jump host)**: um servidor de entrada exposto; dele você salta para os internos, que não ficam expostos.

## Na prática

```bash
ssh usuario@10.0.0.5
ssh -p 2222 usuario@10.0.0.5               # porta diferente
ssh -i ~/.ssh/cliente.pem ubuntu@54.1.2.3  # com chave específica

ssh-keygen -t ed25519 -C "notebook-suporte"   # gerar seu par de chaves
ssh-copy-id usuario@10.0.0.5                   # instalar sua chave pública no servidor (Linux)

scp relatorio.txt usuario@10.0.0.5:/tmp/       # copiar arquivo
```

Saltar por um bastion:

```bash
ssh -J usuario@bastion.cliente.com.br usuario@10.50.0.20
```

Túnel para abrir uma interface web interna (ex.: o Zabbix ou um switch) pelo navegador:

```bash
ssh -L 8080:10.50.0.30:80 usuario@bastion.cliente.com.br
# depois abra http://localhost:8080
```

Atalhos em `~/.ssh/config`:

```texto
Host cliente-bastion
    HostName bastion.cliente.com.br
    User suporte
    IdentityFile ~/.ssh/id_ed25519
```

Aí basta `ssh cliente-bastion`.

## Problemas comuns

- **`Connection refused`**: o SSH não está rodando ou está em outra porta.
- **`Connection timed out`**: [[firewall]], [[security-group]] ou rota impedindo. Teste com `Test-NetConnection host -Port 22`.
- **`Permission denied (publickey)`**: chave errada, usuário errado (ex.: `ubuntu` vs `ec2-user`) ou permissão do arquivo de chave aberta demais.
- **`REMOTE HOST IDENTIFICATION HAS CHANGED`**: o servidor foi reinstalado ou o IP agora é de outra máquina. Se for esperado, remova a chave antiga com `ssh-keygen -R <host>`. Se não for esperado, **desconfie**.
- **Switch antigo recusa conexão** (`no matching key exchange method`): algoritmos legados. Ex.: `ssh -oKexAlgorithms=+diffie-hellman-group14-sha1 -oHostKeyAlgorithms=+ssh-rsa usuario@switch`.
