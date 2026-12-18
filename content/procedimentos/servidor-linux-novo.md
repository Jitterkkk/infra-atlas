---
id: servidor-linux-novo
titulo: Colocar um servidor Linux em produção
tipo: procedimento
categoria: servidores
nivel: intermediario
resumo: 'Ubuntu Server do zero ao uso: atualizado, com nome, IP fixo, hora certa, usuários com sudo, SSH só por chave, firewall, atualização automática de segurança, Zabbix e backup.'
sinonimos: [instalar ubuntu server, servidor linux novo, netplan, ip fixo linux, ssh por chave, ssh-copy-id, ufw, unattended-upgrades, hostnamectl, timedatectl, hardening linux]
tags: [linux, servidores, implantacao]
relacionados: [linux-servidor, ssh, servidor, atualizacoes-de-servidor, zabbix, adicionar-host-zabbix, backup, servidor-windows-novo]
---

## Quando usar

Ao subir uma VM ou servidor Linux novo (Zabbix, proxy, sistema web, ferramenta interna). Os comandos são do **Ubuntu Server LTS**; no Rocky/AlmaLinux a ideia é a mesma com `dnf` e `firewalld`.

## Antes de começar

- Nome e IP definidos e livres (ex.: `srv-web01`, `192.168.1.17`), fora da faixa do DHCP.
- Recursos da VM (CPU, memória, disco) de acordo com o que vai rodar.
- Sua **chave SSH** criada no notebook. Se ainda não tem: `ssh-keygen -t ed25519` (no PowerShell ou no Linux).
- Acesso ao console da VM ou à [[idrac-ilo]]: se o SSH falhar no meio, é por ali que você volta.

## Passo a passo

1. **Instalação**: Ubuntu Server LTS, marque **Install OpenSSH server**. Crie um usuário **com o seu nome** (nada de usuário genérico compartilhado).
2. **Atualizar tudo** e reiniciar:
   ```bash
   sudo apt update && sudo apt full-upgrade -y
   sudo reboot
   ```
3. **Nome do servidor**:
   ```bash
   sudo hostnamectl set-hostname srv-web01
   ```
4. **IP fixo** no netplan. Edite o arquivo em `/etc/netplan/` (o nome varia) e deixe assim, trocando `ens18` pelo nome da sua placa (`ip a` mostra):
   ```texto
   network:
     version: 2
     ethernets:
       ens18:
         addresses: [192.168.1.17/24]
         routes:
           - to: default
             via: 192.168.1.1
         nameservers:
           addresses: [192.168.1.10]
   ```
   Aplique com `sudo netplan try`: se você perder o acesso, ele **desfaz sozinho** em 2 minutos. Deu certo, aperte Enter para confirmar.
5. **Fuso e hora**:
   ```bash
   sudo timedatectl set-timezone America/Sao_Paulo
   timedatectl          # "System clock synchronized: yes"
   ```
6. **Usuários da equipe**, cada um com o seu, no grupo `sudo`:
   ```bash
   sudo adduser joao
   sudo usermod -aG sudo joao
   ```
7. **SSH por chave** ([[ssh]]). Do seu notebook:
   ```bash
   ssh-copy-id analista@192.168.1.17
   ```
   ```powershell
   # No Windows, que não tem ssh-copy-id:
   Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | ssh analista@192.168.1.17 "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"
   ```
   **Abra uma nova janela e confirme que entra sem senha.** Só então desligue a senha e o login do root em `/etc/ssh/sshd_config`:
   ```texto
   PermitRootLogin no
   PasswordAuthentication no
   ```
   ```bash
   sudo sshd -t && sudo systemctl restart ssh
   sudo sshd -T | grep -E "passwordauthentication|permitrootlogin"   # confere o que valeu de verdade
   ```
8. **Firewall** (libere o SSH **antes** de ligar):
   ```bash
   sudo ufw allow OpenSSH
   sudo ufw allow from 192.168.1.15 to any port 10050 proto tcp   # 192.168.1.15 = Zabbix server ou proxy
   sudo ufw enable
   sudo ufw status numbered
   ```
9. **Atualização automática de segurança** ([[atualizacoes-de-servidor]]):
   ```bash
   sudo apt install unattended-upgrades
   sudo dpkg-reconfigure -plow unattended-upgrades
   ```
10. **Zabbix**: instale o `zabbix-agent2` pelo repositório oficial do Zabbix, ajuste `Server`, `ServerActive` e `Hostname` em `/etc/zabbix/zabbix_agent2.conf`, `sudo systemctl enable --now zabbix-agent2` e cadastre o host ([[adicionar-host-zabbix]]).
11. **Backup**: inclua a VM (ou os dados e configurações) no [[backup]] e teste uma restauração.
12. **Documente** na página do cliente: nome, IP, função, versão, quem tem acesso e onde ficam as configurações importantes.

## Checklist

- [ ] Sistema totalmente atualizado
- [ ] Nome definido com `hostnamectl`
- [ ] IP fixo no netplan, testado com `netplan try`
- [ ] Fuso America/Sao_Paulo e hora sincronizada
- [ ] Um usuário por pessoa, com sudo
- [ ] SSH por chave testado, senha e root desligados
- [ ] ufw ligado, só com as portas necessárias
- [ ] unattended-upgrades ativo
- [ ] Zabbix agent2 rodando e host com dados
- [ ] No backup, com restauração testada
- [ ] Documentado na página do cliente

## Se der errado

- **Perdi o SSH depois de mudar a rede**: se usou `netplan try`, espere 2 minutos que volta. Se não, entre pelo console da VM ou pela iDRAC e corrija o arquivo.
- **Perdi o SSH depois do ufw**: pelo console, `sudo ufw allow OpenSSH` ou `sudo ufw disable`.
- **A senha continua funcionando no SSH**: um arquivo em `/etc/ssh/sshd_config.d/` está ligando a senha de novo (é lido antes do principal). Corrija lá e reinicie o `ssh`.
- **`sudo: unable to resolve host srv-web01`**: o nome novo não está no `/etc/hosts`. Acrescente a linha `127.0.1.1 srv-web01`.
- **Hora não sincroniza**: a rede bloqueia NTP (porta 123/UDP). Aponte para o NTP interno (o controlador de domínio) em `/etc/systemd/timesyncd.conf`.
