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

## Problemas comuns

- **Timeout ao conectar na VM**: porta não liberada no SG, origem errada (seu IP público mudou) ou a VM sem IP público.
- **SG certo e mesmo assim bloqueado**: Network ACL (AWS), NSG da sub-rede (Azure) ou firewall do sistema operacional.
- **Regra adicionada no SG errado**: confira qual SG está realmente associado à interface da VM.
- **Liberou a porta, mas o serviço não responde**: aí o problema é o serviço ([[tcp-udp-portas]]).
