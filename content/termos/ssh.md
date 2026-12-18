---
id: ssh
titulo: SSH
tipo: termo
categoria: servidores
nivel: basico
resumo: Acesso remoto seguro por terminal a servidores Linux, roteadores e switches. Também faz túneis e transfere arquivos.
sinonimos: [Secure Shell, OpenSSH, PuTTY, chave SSH, scp, sftp, túnel SSH, bastion, jump host]
tags: [acesso-remoto, linux, cli]
relacionados: [rdp, tcp-udp-portas, cisco-ios, mikrotik-routeros, acessar-vm-na-nuvem, linux-servidor, servidor]
---

## O que é?

O **SSH (Secure Shell)** abre um terminal remoto criptografado, por padrão na porta **TCP 22**. É como se você estivesse com teclado e tela no equipamento.

Serve para:

- administrar servidores Linux ([[linux-servidor]])
- acessar [[roteador]]es e [[switch]]es ([[cisco-ios]], [[mikrotik-routeros]])
- copiar arquivos (`scp`, `sftp`)
- criar **túneis** para chegar em serviços internos

O Windows 10/11 já tem cliente SSH nativo (`ssh` no PowerShell). PuTTY e MobaXterm são alternativas gráficas.

```anatomia
titulo: Desmontando um comando ssh
linhas:
  - "ssh [usr:suporte]@[host:192.168.1.10] [porta:-p 2222] [chave:-i ~/.ssh/id_ed25519]"
grupos:
  usr: Usuário | Com qual usuário entrar no servidor.
  host: Servidor | IP ou nome do destino.
  porta: Porta | Só é preciso se não for a 22 (a padrão).
  chave: Chave | Qual chave privada usar. Sem isso, o ssh tenta as chaves padrão e depois pede senha.
```

> [!ANALOGIA]
> Login com chave funciona como **cadeado e chave**. A **chave pública** é um cadeado: você pode distribuir cópias à vontade e instalar em todos os servidores (`authorized_keys`). A **chave privada** é a única chave que abre esses cadeados, e ela **nunca sai do seu computador**.

## Como funciona?

1. O cliente conecta na porta 22 e recebe a **chave do servidor** (host key). Na primeira vez você confirma; depois o cliente lembra dela e avisa se mudar.
2. Os dois combinam a criptografia.
3. Você se autentica com **senha** ou, melhor, com **chave**:
   - **Chave privada**: fica com você (nunca compartilhe)
   - **Chave pública**: vai para o servidor, em `~/.ssh/authorized_keys`

```cena
titulo: O que acontece quando você digita ssh
equipamentos:
  - id: nb
    tipo: notebook
    nome: Seu notebook
    linhas: [chave privada]
    pos: [0, 0]
  - id: net
    tipo: internet
    nome: Rede / VPN
    pos: [1, 0]
  - id: srv
    tipo: servidor
    nome: Servidor Linux
    linhas: [porta 22, authorized_keys]
    pos: [2, 0]
cabos: [nb - net, net - srv]
tabelas:
  - id: kh
    titulo: ~/.ssh/known_hosts (no notebook)
    colunas: [Servidor, Impressão digital]
passos:
  - texto: Você roda `ssh suporte@192.168.1.10`. O cliente abre uma conexão TCP na porta 22.
    envia: nb > net > srv
    rotulo: Olá
    campos:
      Porta destino: 22/TCP
  - texto: "O servidor se apresenta com a **impressão digital** (fingerprint) da chave dele. Na primeira vez o ssh pergunta se você confia. Ao aceitar, ela fica guardada em `known_hosts`."
    envia: srv > net > nb
    rotulo: Fingerprint
    tipo: resposta
    campos:
      Chave do servidor: ED25519
      Fingerprint: SHA256:Xk3f…q9Ls
    tabelas:
      kh:
        - [192.168.1.10, SHA256:Xk3f…q9Ls]
  - texto: Agora o servidor precisa saber quem é você. Ele manda um **desafio** que só quem tem a chave privada consegue assinar.
    envia: srv > net > nb
    rotulo: Desafio
    tipo: resposta
  - texto: "O notebook assina com a chave privada (que nunca trafega) e o servidor confere com a chave pública em `authorized_keys`. Bateu: você entrou, **sem senha nenhuma passar pela rede**."
    envia: nb > net > srv
    rotulo: Assinatura
    campos:
      Usuário: suporte
      Prova: assinatura da chave privada
  - texto: "A partir daqui tudo é **criptografado**: comandos, saídas, arquivos (scp/sftp) e túneis (-L). Quem estiver no meio do caminho vê só dados embaralhados."
    envia: [nb > net > srv]
    rotulo: Sessão
    tipo: resposta
```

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

> [!SITUACAO]
> **"WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!"** O ssh se recusa a conectar num servidor que você acessava todo dia. Ele está dizendo: a impressão digital mudou desde a última vez.
>
> - Se o servidor foi **reinstalado** ou o IP agora é de outra máquina (bem comum em VM recriada), é esperado. Confirme com quem fez a mudança e remova a entrada antiga: `ssh-keygen -R 192.168.1.10`.
> - Se **ninguém mexeu** no servidor, pare e investigue: pode ser alguém se passando por ele no caminho. Não aceite às cegas.

## Problemas comuns

- **`Connection refused`**: o SSH não está rodando ou está em outra porta.
- **`Connection timed out`**: [[firewall]], [[security-group]] ou rota impedindo. Teste com `Test-NetConnection host -Port 22`.
- **`Permission denied (publickey)`**: chave errada, usuário errado (ex.: `ubuntu` vs `ec2-user`) ou permissão do arquivo de chave aberta demais.
- **`REMOTE HOST IDENTIFICATION HAS CHANGED`**: o servidor foi reinstalado ou o IP agora é de outra máquina. Se for esperado, remova a chave antiga com `ssh-keygen -R <host>`. Se não for esperado, **desconfie**.
- **Switch antigo recusa conexão** (`no matching key exchange method`): algoritmos legados. Ex.: `ssh -oKexAlgorithms=+diffie-hellman-group14-sha1 -oHostKeyAlgorithms=+ssh-rsa usuario@switch`.
