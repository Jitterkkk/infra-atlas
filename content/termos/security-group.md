---
id: security-group
titulo: Security Group / NSG
tipo: termo
categoria: nuvem
nivel: intermediario
resumo: O firewall de cada máquina na nuvem. Define quais portas e origens podem chegar na VM. É o motivo número 1 de "não consigo acessar a VM".
sinonimos: [security group, SG, grupo de segurança, NSG, Network Security Group, regras de entrada, inbound rules]
tags: [nuvem, seguranca, firewall]
relacionados: [firewall, vpc, tcp-udp-portas, acessar-vm-na-nuvem, ssh, rdp]
---

## O que é?

Um **Security Group** (AWS) ou **NSG – Network Security Group** (Azure) é um [[firewall]] virtual aplicado às interfaces de rede das VMs (e, no Azure, também às sub-redes).

Exemplo de regras de entrada de um servidor web:

| Tipo | Protocolo | Porta | Origem | Motivo |
|---|---|---|---|---|
| HTTPS | TCP | 443 | `0.0.0.0/0` | Site público |
| SSH | TCP | 22 | `203.0.113.10/32` | Só do IP fixo do escritório |
| Zabbix agent | TCP | 10050 | SG do Zabbix proxy | Monitoramento |
| ICMP | ICMP | — | `10.0.0.0/8` | Ping da rede interna |

```anatomia
titulo: Desmontando uma regra de entrada
linhas:
  - Regra 1: "[tipo:SSH] · [proto:TCP] · [porta:22] · [origem:203.0.113.10/32]"
  - Regra 2: "[tipo:HTTPS] · [proto:TCP] · [porta:443] · [origem:0.0.0.0/0]"
grupos:
  tipo: Tipo | Só um apelido para facilitar. O que vale é protocolo + porta.
  proto: Protocolo | TCP, UDP, ou ICMP (para ping).
  porta: Porta | Qual serviço da VM fica acessível.
  origem: Origem | De onde pode vir. **/32 é um único IP** (o do escritório). **0.0.0.0/0 é a internet inteira**, só para o que é público de verdade, como um site.
```

> [!ANALOGIA]
> O security group é a **lista de convidados na porta de cada VM**. Só entra quem está na lista (porta + origem). Não existe "proibir fulano": quem não está na lista simplesmente não entra. E ele lembra de quem saiu: a resposta de algo que a VM pediu sempre volta (é **stateful**).

## Como funciona?

**AWS Security Group**

- Só tem regras de **permitir**. O que não está liberado, está bloqueado.
- É **stateful**: se a entrada foi permitida, a resposta sai sozinha.
- A origem pode ser um IP/CIDR **ou outro security group** (ex.: "qualquer instância do SG do proxy").
- Uma VM pode ter vários SGs; as regras somam.
- Existe também a **Network ACL** na sub-rede: stateless, com permitir e negar. Menos usada, mas pode bloquear sem você perceber.

**Azure NSG**

- Tem regras de **permitir e negar**, com **prioridade** (número menor vence).
- Pode estar na sub-rede **e** na placa de rede da VM: o tráfego precisa passar pelos dois.
- Tem regras padrão no fim da lista (permite tráfego da VNet, nega o resto da internet).

```cena
titulo: O security group na porta da VM
equipamentos:
  - id: esc
    tipo: pc
    nome: Escritório
    linhas: [203.0.113.10]
    pos: [0, 0]
  - id: out
    tipo: pessoa
    nome: Outro IP qualquer
    pos: [0, 1]
  - id: net
    tipo: internet
    nome: Internet
    pos: [1, 0.5]
  - id: sg
    tipo: firewall
    nome: Security group
    pos: [2, 0.5]
  - id: vm
    tipo: vm
    nome: VM na nuvem
    pos: [3, 0.5]
cabos: [esc - net, out - net, net - sg, sg - vm]
tabelas:
  - id: regras
    titulo: Regras de entrada
    colunas: [Porta, Origem]
    linhas:
      - [22 (SSH), 203.0.113.10/32]
      - [443 (HTTPS), 0.0.0.0/0]
passos:
  - texto: O security group fica "colado" na VM e confere cada conexão que chega contra a lista de regras de entrada.
    destaque: [sg]
  - texto: O escritório abre SSH. Porta 22, vindo de 203.0.113.10, está na lista. Passa.
    envia: esc > net > sg > vm
    rotulo: SSH 22
    campos:
      Origem: 203.0.113.10
      Porta: 22
      Regra: 22 de 203.0.113.10/32 ✔
  - texto: "Outro IP tenta SSH. Não está na lista: o SG **descarta em silêncio**. Para quem tenta, aparece **timeout**. É o motivo número 1 de \"não consigo conectar na VM\"."
    envia: out > net > sg
    rotulo: SSH 22
    tipo: erro
    bloqueado: true
    campos:
      Origem: 198.51.100.77
      Porta: 22
      Regra: nenhuma combina ✘
  - texto: O mesmo IP acessa o site. Porta 443 está liberada para qualquer origem (0.0.0.0/0). Passa.
    envia: out > net > sg > vm
    rotulo: HTTPS 443
    campos:
      Origem: 198.51.100.77
      Porta: 443
      Regra: 443 de 0.0.0.0/0 ✔
  - texto: A resposta da VM volta sem precisar de regra de saída específica, porque o SG é **stateful** e lembra da conexão.
    envia: vm > sg > net > out
    rotulo: Resposta
    tipo: resposta
```

## Como age nos equipamentos?

- Fica entre a rede da [[vpc]] e a VM. Mesmo que a rota e o IP público estejam certos, o SG pode barrar.
- O firewall **dentro** da VM (Windows Firewall, ufw) continua valendo: são duas camadas.
- É a forma correta de restringir [[ssh]] e [[rdp]] a origens conhecidas.

## Na prática

```bash
# AWS: ver regras e liberar SSH só para um IP
aws ec2 describe-security-groups --group-ids <sg-id> --output table
aws ec2 authorize-security-group-ingress --group-id <sg-id> \
    --protocol tcp --port 22 --cidr 203.0.113.10/32
```

```bash
# Azure: listar regras de um NSG
az network nsg rule list --resource-group <rg> --nsg-name <nsg> --output table
```

Descobrir o seu IP público para usar como origem: `curl ifconfig.me`.

> [!PERIGO]
> Regra com origem `0.0.0.0/0` nas portas 22 (SSH), 3389 (RDP), 3306/5432/1433 (bancos) expõe o servidor para a internet inteira. Restrinja a origem ou use [[vpn]]/bastion.

> [!SITUACAO]
> **"Estou no cliente e preciso de SSH na VM agora."** Não abra a porta 22 para `0.0.0.0/0`, nem "só por 5 minutos".
>
> 1. Descubra o IP público de onde você está: `curl ifconfig.me` (ou `(Invoke-RestMethod ifconfig.me)` no PowerShell).
> 2. Adicione uma regra **22 com origem `<seu-ip>/32`** e uma descrição: "acesso temporário - nome - data".
> 3. Terminou? **Remova a regra.** Regras temporárias esquecidas viram brechas permanentes.

## Problemas comuns

- **Timeout ao conectar na VM**: porta não liberada no SG, origem errada (seu IP público mudou) ou a VM sem IP público.
- **SG certo e mesmo assim bloqueado**: Network ACL (AWS), NSG da sub-rede (Azure) ou firewall do sistema operacional.
- **Regra adicionada no SG errado**: confira qual SG está realmente associado à interface da VM.
- **Liberou a porta, mas o serviço não responde**: aí o problema é o serviço ([[tcp-udp-portas]]).
