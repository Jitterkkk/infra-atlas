---
id: linux-servidor
titulo: Linux em servidores
tipo: termo
categoria: servidores
nivel: basico
resumo: O sistema de boa parte dos servidores fora do mundo Microsoft (Zabbix, sites, proxies, appliances). Sem tela gráfica, administrado por SSH, com tudo configurado em arquivos de texto.
sinonimos: [Linux, Ubuntu Server, Debian, Red Hat, RHEL, Rocky Linux, AlmaLinux, distribuição, distro, terminal, shell, bash, sudo, root, apt, dnf, pacote, systemd, permissões, chmod, chown, /etc, /var/log, nano, vim]
tags: [linux, servidores, terminal]
relacionados: [servidor, ssh, servicos-do-sistema, logs-do-sistema, windows-server, zabbix, servidor-linux-novo]
---

## O que é?

**Linux** é um sistema operacional livre. Em servidor ele roda **sem interface gráfica**: você entra por [[ssh]] e trabalha digitando comandos. É leve, estável e não tem custo de licença, por isso aparece em muito lugar: o [[zabbix]] e o [[zabbix-proxy]], sites e sistemas web, bancos de dados, o Proxmox ([[virtualizacao]]), NAS de backup e VMs na nuvem.

Linux vem em **distribuições** (distros): o mesmo núcleo com pacotes e ferramentas diferentes.

| Família | Distribuições | Instalar programa | Onde você encontra |
|---|---|---|---|
| Debian | **Ubuntu Server**, Debian | `apt` | A mais comum em VM, Zabbix, nuvem |
| Red Hat | RHEL, **Rocky Linux**, AlmaLinux | `dnf` | Empresas maiores, sistemas homologados |

Prefira versões **LTS** (suporte longo): o Ubuntu Server LTS recebe atualizações de segurança por 5 anos.

> [!ANALOGIA]
> Um servidor Linux é uma **cozinha profissional** onde tudo tem lugar fixo. As receitas ficam num armário só (`/etc`, as configurações). O caderno de ocorrências fica em outro (`/var/log`, os logs). Cada cozinheiro tem seu armário pessoal (`/home`). Só o **chef** (o usuário `root`) mexe em tudo; os outros pedem a chave dele na hora de fazer algo sério, e isso é o `sudo`. Fica anotado quem pediu a chave e quando.

**As pastas que você vai usar**

| Pasta | O que tem | Equivalente no Windows |
|---|---|---|
| `/etc` | Configuração de tudo (texto puro) | Registro + `Program Files` |
| `/var/log` | Logs ([[logs-do-sistema]]) | Visualizador de Eventos |
| `/home/<usuario>` | Arquivos de cada usuário | `C:\Users` |
| `/root` | Pasta do administrador | Perfil do Administrador |
| `/var/lib` | Dados dos programas (banco, Docker) | `ProgramData` |
| `/tmp` | Temporários | `%TEMP%` |
| `/opt` | Programas instalados à parte | `Program Files` |

Duas coisas para ler logo de cara: o **prompt** (onde você está) e as **permissões** de um arquivo (`ls -l`):

```anatomia
titulo: Lendo o prompt e as permissões
linhas:
  - Prompt: "[usr:analista]@[host:srv-zabbix]:[dir:/etc/zabbix][tipo:$] [cmd:sudo systemctl restart zabbix-server]"
  - ls -l: "[perm:-rw-r-----] 1 [dono:root] [grupo:zabbix] 2140 dez 15 09:12 zabbix_server.conf"
grupos:
  usr: 'Usuário | Com quem você entrou. Confira antes de mexer: é o usuário certo?'
  host: 'Servidor | Em qual máquina você está. **Olhe sempre isto antes de um comando perigoso**: é muito fácil esquecer uma janela aberta no servidor errado.'
  dir: Pasta atual | `~` quer dizer a sua pasta pessoal (`/home/analista`).
  tipo: 'Nível | `$` é usuário comum. `#` é **root**: tudo que você digitar tem poder total.'
  cmd: Comando | `sudo` na frente executa como root, pedindo a sua senha (não a do root).
  perm: 'Permissões | Primeiro caractere: `-` arquivo, `d` pasta. Depois 3 trincas de `r` (ler), `w` (escrever), `x` (executar): **dono**, **grupo** e **outros**. Aqui: o dono lê e escreve, o grupo só lê, os outros nada.'
  dono: Dono | Usuário dono do arquivo. Muda com `chown`.
  grupo: Grupo | Grupo do arquivo. O serviço do Zabbix roda no grupo `zabbix`, então consegue ler a configuração.
rodape: "Permissão também vira número: r=4, w=2, x=1. `-rw-r-----` é 640 (6=4+2, 4, 0). Por isso `chmod 640 arquivo`."
```

## Como funciona?

- Ao ligar, o **systemd** sobe os serviços marcados para iniciar ([[servicos-do-sistema]]).
- Programas vêm de **repositórios**: `apt install` baixa o pacote já testado para a sua versão, com as dependências.
- Toda configuração é **arquivo de texto**. Mudou o arquivo, reinicie (ou recarregue) o serviço para ele ler de novo.
- Cada ação importante fica registrada no **journal** e em `/var/log`.

```cena
titulo: Uma sessão de trabalho num servidor Linux
equipamentos:
  - id: nb
    tipo: notebook
    nome: Seu notebook
    pos: [0, 0.5]
  - id: fw
    tipo: firewall
    nome: Firewall / VPN
    pos: [1, 0.5]
  - id: srv
    tipo: servidor
    nome: srv-zabbix
    linhas: [192.168.1.15, Ubuntu Server 24.04]
    pos: [2.5, 0.5]
cabos: [nb = fw (VPN), fw - srv]
tabelas:
  - id: log
    titulo: Registrado em /var/log/auth.log e no journal
    colunas: [Hora, O que aconteceu]
passos:
  - texto: "Você conecta por [[ssh]], porta 22: `ssh analista@192.168.1.15`. O servidor confere sua **chave** (ou senha) e abre o terminal."
    envia: nb > fw > srv
    rotulo: SSH 22
    campos:
      Porta destino: 22 (SSH)
      Usuário: analista
    tabelas:
      log:
        - [09:10, analista entrou por SSH]
  - texto: "Você troca um parâmetro da configuração: `sudo nano /etc/zabbix/zabbix_server.conf`. O `sudo` pede **a sua** senha e anota quem fez."
    envia: nb > fw > srv
    rotulo: sudo nano
    tabelas:
      log:
        - [09:12, analista usou sudo para editar o .conf]
  - texto: "Arquivo salvo, mas o serviço ainda roda com a configuração antiga. Reinicie: `sudo systemctl restart zabbix-server`. Quem faz isso é o **systemd**."
    envia: nb > fw > srv
    rotulo: systemctl restart
    atualiza:
      srv: [192.168.1.15, reiniciando o serviço]
    tabelas:
      log:
        - [09:13, zabbix-server parado e iniciado]
  - texto: "Confira se subiu: `systemctl status zabbix-server` deve mostrar **active (running)**. Se mostrar **failed**, o erro está em `journalctl -u zabbix-server -n 30`."
    envia: srv > fw > nb
    rotulo: active (running)
    tipo: resposta
    atualiza:
      srv: [192.168.1.15, serviço no ar]
```

## Como age nos equipamentos?

- **IP fixo** configurado no **netplan** (Ubuntu): arquivo em `/etc/netplan/`, aplicado com `sudo netplan try` (volta sozinho se você perder o acesso).
- **Firewall** local com `ufw` (Ubuntu) ou `firewalld` (Red Hat). Libere o SSH **antes** de ativar.
- **No [[zabbix]]**: `zabbix-agent2` instalado e o modelo "Linux by Zabbix agent".
- **Atualizações de segurança** automáticas com `unattended-upgrades` ([[atualizacoes-de-servidor]]).

## Na prática

Para quem vem do Windows, a tradução dos comandos do dia a dia:

| O que fazer | Linux | No Windows |
|---|---|---|
| Ver IP e placas | `ip a` | `ipconfig` |
| Ver rotas | `ip r` | `route print` |
| Testar uma porta | `nc -zv 192.168.1.10 443` | `Test-NetConnection -Port 443` |
| Estado de um serviço | `systemctl status nginx` | `Get-Service` |
| Logs de um serviço | `journalctl -u nginx -n 50` | Visualizador de Eventos |
| Processos e CPU | `top` ou `htop` | Gerenciador de Tarefas |
| Espaço em disco | `df -h` | `Get-Volume` |
| Memória | `free -h` | Gerenciador de Tarefas |
| Portas escutando | `sudo ss -tlnp` | `netstat -ano` |
| Instalar programa | `sudo apt install htop` | Instalador / `Install-WindowsFeature` |
| Atualizar tudo | `sudo apt update && sudo apt upgrade` | Windows Update |
| Editar um arquivo | `sudo nano /etc/arquivo.conf` | Bloco de Notas |
| Reiniciar | `sudo reboot` | `Restart-Computer` |

```bash
# Antes de editar qualquer configuração, guarde uma cópia com a data
sudo cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.bak-$(date +%F)

# Ver quem você é, onde está e em que servidor
whoami; pwd; hostname

# Dar permissão de sudo para um usuário
sudo usermod -aG sudo joao
```

> [!SITUACAO]
> **"Mexi na configuração e o site não sobe mais."**
>
> 1. **Ver o estado**: `systemctl status nginx` mostra **failed (Result: exit-code)**.
> 2. **Ler o motivo**: `journalctl -u nginx -n 30`. Lá aparece algo como `unexpected "}" in /etc/nginx/sites-enabled/site:27`: arquivo, linha e o erro.
> 3. **Testar a configuração antes de subir**: muitos programas têm um teste. `sudo nginx -t` para o Nginx, `sudo apachectl configtest` para o Apache.
> 4. **Corrigir** a linha, ou voltar a cópia: `sudo cp nginx.conf.bak-2026-12-17 nginx.conf`.
> 5. `sudo systemctl restart nginx` e conferir de novo o `status`.
>
> Por isso a regra: **copiar antes de editar** e **testar antes de reiniciar**.

## Problemas comuns

- **`Permission denied`**: faltou o `sudo`, ou o seu usuário não está no grupo `sudo`.
- **`Could not get lock /var/lib/dpkg/lock-frontend`**: outro `apt` está rodando (geralmente a atualização automática). Espere terminar; não apague o arquivo de trava.
- **Trancado do lado de fora**: ativou o `ufw` sem liberar o SSH, ou desligou a senha antes de testar a chave. Só volta pelo console do hypervisor ou pela [[idrac-ilo]].
- **Disco cheio por logs**: veja [[disco-cheio-servidor]].
- **Hora errada**: `timedatectl` para conferir, `sudo timedatectl set-timezone America/Sao_Paulo` para acertar o fuso. Hora errada atrapalha log, certificado e o Zabbix.
- **Comando no servidor errado**: confira o `hostname` no prompt antes de `reboot`, `rm` ou `systemctl stop`.
