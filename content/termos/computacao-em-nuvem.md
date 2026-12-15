---
id: computacao-em-nuvem
titulo: Computação em nuvem
tipo: termo
categoria: nuvem
nivel: basico
resumo: Alugar servidores, rede, armazenamento e serviços de um provedor (AWS, Azure, Google Cloud) em vez de manter hardware próprio. Paga pelo que usa.
sinonimos: [nuvem, cloud, AWS, Azure, Google Cloud, GCP, IaaS, PaaS, SaaS, região, zona de disponibilidade]
tags: [nuvem, fundamentos]
relacionados: [vpc, security-group, iam-e-mfa, virtualizacao, acessar-console-nuvem]
---

## O que é?

**Computação em nuvem** é usar recursos de TI de um provedor pela internet, sob demanda. Por baixo é [[virtualizacao]] em escala gigante; para você, aparece como um painel (console) e uma API.

Modelos de serviço:

| Modelo | Você gerencia | O provedor gerencia | Exemplos |
|---|---|---|---|
| **IaaS** (infraestrutura) | Sistema operacional, aplicações, dados | Hardware, rede física, virtualização | VMs (EC2, Azure VM) |
| **PaaS** (plataforma) | Aplicação e dados | Também o SO e o runtime | Banco gerenciado (RDS), App Service |
| **SaaS** (software) | Só o uso e os dados | Tudo | Microsoft 365, Google Workspace |

## Como funciona?

- **Região**: um conjunto de datacenters numa área geográfica. No Brasil: `sa-east-1` (AWS, São Paulo), *Brazil South* (Azure).
- **Zona de disponibilidade (AZ)**: datacenters separados dentro da região. Espalhar recursos em AZs diferentes dá redundância.
- **Conta / assinatura**: onde os recursos e a cobrança ficam. Uma empresa costuma ter várias (produção, homologação, um cliente por conta).
- **Responsabilidade compartilhada**: o provedor cuida do datacenter; **você** cuida das configurações, acessos, atualizações e backups.

### Mesma coisa, nomes diferentes

| Conceito | AWS | Azure | Google Cloud |
|---|---|---|---|
| Máquina virtual | EC2 | Virtual Machines | Compute Engine |
| Rede virtual | [[vpc]] | VNet | VPC |
| Firewall da VM | [[security-group]] | NSG | Firewall rules |
| Identidade e acesso | [[iam-e-mfa]] (IAM) | Entra ID + RBAC | IAM |
| Armazenamento de arquivos | S3 | Blob Storage | Cloud Storage |
| Monitoramento | CloudWatch | Azure Monitor | Cloud Monitoring |
| Linha de comando | `aws` | `az` | `gcloud` |

## Como age nos equipamentos?

- A "rede" da nuvem é toda virtual: [[vpc]], sub-redes, tabelas de rotas e [[security-group]] no lugar de switches, roteadores e firewalls físicos.
- A ligação com a empresa ou com o cliente é por [[vpn]] site-to-site ou link dedicado (Direct Connect, ExpressRoute).
- VMs na nuvem também podem ser monitoradas no [[zabbix]] (agent dentro delas) ou pelas métricas nativas do provedor.

## Na prática

O fluxo de acesso está em [[acessar-console-nuvem]] e [[acessar-vm-na-nuvem]].

Conferir rapidamente em qual conta e região você está:

```bash
aws sts get-caller-identity
aws configure get region
```

```bash
az account show --output table
```

> [!ATENCAO]
> Na nuvem, **tudo o que fica ligado cobra**: VM parada com disco, IP público sem uso, snapshots antigos, NAT Gateway. Antes de criar algo, confira a região e a conta certas.

## Problemas comuns

- **"Sumiu tudo"**: você está olhando a **região** errada no console.
- **Conta errada**: o terminal usa um perfil/assinatura diferente do console.
- **Conta de luz surpresa**: recursos de teste esquecidos ligados.
- **VM sem acesso**: quase sempre [[security-group]], IP público ou rota. Veja [[acessar-vm-na-nuvem]].
