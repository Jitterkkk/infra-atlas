---
id: vpc
titulo: VPC / VNet (rede virtual na nuvem)
tipo: termo
categoria: nuvem
nivel: intermediario
resumo: A rede privada da sua conta na nuvem, com sub-redes, rotas e saída para a internet. É o equivalente virtual da LAN, do roteador e do switch.
sinonimos: [VPC, VNet, Virtual Private Cloud, rede virtual, sub-rede pública, sub-rede privada, Internet Gateway, NAT Gateway, peering]
tags: [nuvem, rede]
relacionados: [computacao-em-nuvem, security-group, mascara-de-rede, tabela-de-roteamento, nat, vpn]
---

## O que é?

Uma **VPC** (AWS, Google Cloud) ou **VNet** (Azure) é a rede isolada onde ficam seus recursos de nuvem. Você define:

- o bloco de endereços (CIDR), ex.: `10.20.0.0/16` ([[mascara-de-rede]])
- as **sub-redes** dentro dele, ex.: `10.20.1.0/24`
- as **tabelas de rotas** de cada sub-rede ([[tabela-de-roteamento]])
- as saídas: internet, outras VPCs, [[vpn]] para a empresa

> [!ANALOGIA]
> A VPC é um **condomínio fechado** que você aluga dentro de uma cidade enorme (a nuvem). As **sub-redes** são as quadras. A quadra **pública** tem portão para a rua (o Internet Gateway). A **privada** não tem portão de entrada: só sai por uma **portaria de saída** (o NAT Gateway), que deixa os moradores saírem e não deixa ninguém de fora entrar.

## Como funciona?

| Componente | Equivalente físico | Função |
|---|---|---|
| VPC / VNet | A rede da empresa | Espaço de endereços isolado |
| Sub-rede | Uma VLAN / um segmento | Fica numa zona de disponibilidade (AWS) |
| Route table | Tabela do roteador | Para onde vai cada destino |
| Internet Gateway | Link de internet | Saída e entrada direta da internet |
| NAT Gateway | Roteador fazendo [[nat]] | Saída para a internet de quem não tem IP público |
| [[security-group]] / NSG | [[firewall]] | Filtra o tráfego de cada VM/sub-rede |
| Peering | Link entre duas redes | Liga duas VPCs/VNets |
| VPN Gateway | Firewall com VPN | Túnel com a empresa ou cliente |

**Sub-rede pública x privada** (na AWS):

- **Pública**: a route table tem `0.0.0.0/0 → Internet Gateway`. VMs com IP público são acessíveis da internet (se o SG permitir).
- **Privada**: `0.0.0.0/0 → NAT Gateway` (ou nenhuma saída). VMs saem para a internet, mas ninguém entra direto. Banco de dados e servidores internos ficam aqui.

```cena
titulo: Sub-rede pública x privada
equipamentos:
  - id: net
    tipo: internet
    nome: Internet
    pos: [0, 0]
  - id: igw
    tipo: roteador
    nome: Internet Gateway
    pos: [1, 0]
  - id: web
    tipo: vm
    nome: VM web
    linhas: [10.20.1.10, IP público ✔]
    pos: [2, 0]
  - id: nat
    tipo: roteador
    nome: NAT Gateway
    linhas: [na sub-rede pública]
    pos: [1, 1]
  - id: db
    tipo: vm
    nome: Banco de dados
    linhas: [10.20.2.20, sem IP público]
    pos: [3, 1]
cabos: [net - igw, igw - web, web - db, db - nat, nat - igw]
areas:
  - nome: Pública 10.20.1.0/24
    itens: [web]
    cor: verde
  - nome: Privada 10.20.2.0/24
    itens: [db]
    cor: roxo
tabelas:
  - id: rotas
    titulo: Rota padrão (0.0.0.0/0) de cada sub-rede
    colunas: [Sub-rede, Vai para]
    linhas:
      - [pública, Internet Gateway]
      - [privada, NAT Gateway]
passos:
  - texto: A VPC é a sua rede privada na nuvem (10.20.0.0/16), dividida em sub-redes. O que faz uma sub-rede ser **pública** é a **tabela de rotas** dela apontar para o Internet Gateway.
    destaque: [igw]
  - texto: Um cliente acessa o site. Entra pelo Internet Gateway e chega na VM web, que tem IP público (e um [[security-group]] liberando a 443).
    envia: net > igw > web
    rotulo: HTTPS
    campos:
      Destino: IP público da VM web
      Porta: 443
  - texto: A VM web consulta o banco **pela rede interna** da VPC. O banco não tem IP público.
    envia: web > db
    rotulo: SQL
    campos:
      Origem: 10.20.1.10
      Destino: 10.20.2.20:5432
  - texto: Alguém tenta chegar no banco direto da internet. Não existe caminho de entrada para a sub-rede privada.
    envia: net > igw > db
    rotulo: "5432?"
    tipo: erro
    bloqueado: true
  - texto: "Mas o banco precisa baixar atualizações. Ele sai pelo **NAT Gateway**: consegue **sair**, mas ninguém consegue **entrar** por ali."
    envia: db > nat > igw > net
    rotulo: Atualização
    tipo: resposta
    campos:
      Rota usada: 0.0.0.0/0 → NAT Gateway
```

## Como age nos equipamentos?

- Cada VM ganha IP privado da sub-rede; o IP público é opcional (na AWS, *Elastic IP* fixo ou IP público automático).
- O "[[gateway]]" da sub-rede é virtual e sempre existe.
- A conexão com a empresa/cliente é por [[vpn]] site-to-site: por isso **o CIDR da VPC não pode repetir** faixas das redes locais.
- Acesso administrativo às VMs privadas: via VPN, bastion ou serviços como AWS Systems Manager / Azure Bastion ([[acessar-vm-na-nuvem]]).

## Na prática

```bash
# AWS
aws ec2 describe-vpcs --region sa-east-1 --output table
aws ec2 describe-subnets --filters Name=vpc-id,Values=<vpc-id> --output table
aws ec2 describe-route-tables --filters Name=vpc-id,Values=<vpc-id>
```

```bash
# Azure
az network vnet list --output table
az network vnet subnet list --resource-group <rg> --vnet-name <vnet> --output table
```

> [!DICA]
> Planeje um CIDR diferente para cada ambiente e cliente (ex.: `10.20.0.0/16` produção, `10.21.0.0/16` homologação) e anote aqui ou na página do cliente. Faixas repetidas impedem VPN e peering depois.

> [!SITUACAO]
> **"Criei a VM e ela não tem internet."** Siga o caminho do pacote:
>
> 1. Em qual **sub-rede** ela está? Veja a **tabela de rotas** dessa sub-rede: tem `0.0.0.0/0` apontando para o Internet Gateway (pública) ou para um NAT Gateway (privada)?
> 2. Se é pública: a VM **tem IP público** (ou Elastic IP)? Sem ele, não sai mesmo com a rota certa.
> 3. O [[security-group]] e a NACL permitem a **saída**?
> 4. Na Azure, o equivalente é a VNet: confira a sub-rede, o NSG e se há IP público ou NAT Gateway associado.

## Problemas comuns

- **VM em sub-rede privada sem internet**: falta NAT Gateway ou a rota `0.0.0.0/0` para ele.
- **VM em sub-rede pública inacessível**: não tem IP público, ou o [[security-group]] bloqueia.
- **Peering/VPN não funciona**: CIDRs sobrepostos, ou faltou adicionar a rota nas route tables dos dois lados.
- **Na AWS, a sub-rede tem menos IPs que o esperado**: 5 IPs de cada sub-rede são reservados.
