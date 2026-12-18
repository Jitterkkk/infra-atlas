---
id: computacao-em-nuvem
titulo: Computação em nuvem
tipo: termo
categoria: nuvem
nivel: basico
resumo: Alugar servidores, rede, armazenamento e serviços de um provedor (AWS, Azure, Google Cloud) em vez de manter hardware próprio. Paga pelo que usa.
sinonimos: [nuvem, cloud, AWS, Azure, Google Cloud, GCP, IaaS, PaaS, SaaS, região, zona de disponibilidade]
tags: [nuvem, fundamentos]
relacionados: [vpc, security-group, iam-e-mfa, virtualizacao, acessar-console-nuvem, microsoft-365, servidor, atualizacoes-de-servidor]
---

## O que é?

**Computação em nuvem** é usar recursos de TI de um provedor pela internet, sob demanda. Por baixo é [[virtualizacao]] em escala gigante; para você, aparece como um painel (console) e uma API.

Modelos de serviço:

| Modelo | Você gerencia | O provedor gerencia | Exemplos |
|---|---|---|---|
| **IaaS** (infraestrutura) | Sistema operacional, aplicações, dados | Hardware, rede física, virtualização | VMs (EC2, Azure VM) |
| **PaaS** (plataforma) | Aplicação e dados | Também o SO e o runtime | Banco gerenciado (RDS), App Service |
| **SaaS** (software) | Só o uso e os dados | Tudo | Microsoft 365, Google Workspace |

> [!ANALOGIA]
> Pense em **carro**. Ter servidor próprio (on-premises) é ter **carro próprio**: você compra, paga seguro, troca pneu, faz tudo. **IaaS** é **alugar um carro**: você dirige e abastece, mas a manutenção é da locadora. **PaaS** é **carro com motorista**: você só diz para onde vai. **SaaS** é **chamar um táxi**: você só usa o serviço.

```camadas
titulo: Quem cuida de cada camada em cada modelo
camadas:
  - nome: Dados, usuários e acessos
    itens: ["**IaaS · você**", "**PaaS · você**", "**SaaS · você**"]
    nota: Sempre seus. Senha fraca, permissão demais e dado apagado são problema seu em qualquer modelo.
  - nome: Aplicação
    itens: ["**IaaS · você**", "**PaaS · você**", SaaS · provedor]
  - nome: Sistema operacional e atualizações
    itens: ["**IaaS · você**", PaaS · provedor, SaaS · provedor]
    nota: Numa VM (IaaS), aplicar patch do Windows/Linux continua sendo trabalho seu.
  - nome: Virtualização, servidores e rede física
    itens: [IaaS · provedor, PaaS · provedor, SaaS · provedor]
  - nome: Datacenter (energia, refrigeração, prédio)
    itens: [IaaS · provedor, PaaS · provedor, SaaS · provedor]
rodape: É o **modelo de responsabilidade compartilhada** (em destaque, o que fica com você). Quanto mais para a direita (SaaS), menos coisa fica com você, mas os dados e os acessos nunca saem da sua mão.
```

## Como funciona?

- **Região**: um conjunto de datacenters numa área geográfica. No Brasil: `sa-east-1` (AWS, São Paulo), *Brazil South* (Azure).
- **Zona de disponibilidade (AZ)**: datacenters separados dentro da região. Espalhar recursos em AZs diferentes dá redundância.
- **Conta / assinatura**: onde os recursos e a cobrança ficam. Uma empresa costuma ter várias (produção, homologação, um cliente por conta).
- **Responsabilidade compartilhada**: o provedor cuida do datacenter; **você** cuida das configurações, acessos, atualizações ([[atualizacoes-de-servidor]]) e backups.
- **Custo em 5 anos**: compare nuvem e equipamento próprio pelo custo total (entrada + mensal × 60 + manutenção), e não só pela entrada. O exemplo mais comum de SaaS que substitui um servidor inteiro é o [[microsoft-365]]. Como montar a conta: [[relatorio-de-diagnostico]].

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

> [!SITUACAO]
> **"A fatura da nuvem do cliente veio o dobro."** Os culpados mais comuns, nessa ordem:
>
> 1. **VM de teste esquecida ligada** (ou um tamanho maior que o necessário).
> 2. **Discos e snapshots órfãos**: a VM foi apagada, mas o disco e os snapshots continuaram cobrando.
> 3. **IP público reservado sem uso** (a AWS cobra por IP público).
> 4. **Tráfego de saída**: backup ou réplica mandando dados para fora da nuvem.
>
> Use o **Cost Explorer** (AWS) ou o **Cost Management** (Azure), agrupe por serviço e por recurso, e crie **tags** por cliente/projeto para a próxima fatura já vir separada. Um **alerta de orçamento** evita a surpresa.

## Problemas comuns

- **"Sumiu tudo"**: você está olhando a **região** errada no console.
- **Conta errada**: o terminal usa um perfil/assinatura diferente do console.
- **Conta de luz surpresa**: recursos de teste esquecidos ligados.
- **VM sem acesso**: quase sempre [[security-group]], IP público ou rota. Veja [[acessar-vm-na-nuvem]].
