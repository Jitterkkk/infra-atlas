---
id: servidor-windows-novo
titulo: Colocar um servidor Windows em produção
tipo: procedimento
categoria: servidores
nivel: intermediario
resumo: Do Windows Server recém-instalado ao servidor pronto para uso, com nome, IP fixo, domínio, atualizações, segurança, backup, monitoramento e documentação.
sinonimos: [instalar windows server, servidor novo, preparar servidor, subir servidor, configurar servidor, ingressar no domínio, IP fixo servidor, checklist servidor novo, comissionamento]
tags: [windows, servidores, implantacao]
relacionados: [windows-server, servidor, active-directory, atualizacoes-de-servidor, backup, zabbix, adicionar-host-zabbix, idrac-ilo, servidor-linux-novo]
---

## Quando usar

Sempre que um Windows Server novo for entrar em uso: servidor físico, VM no hypervisor do cliente ou VM na nuvem. Também serve como **auditoria** de um servidor existente: se ele não passa nesta lista, tem coisa para arrumar.

## Antes de começar

- **Função definida**: o que esse servidor vai fazer (arquivos, ERP, controlador de domínio...) e quem usa.
- **Nome e IP reservados** e anotados, seguindo o padrão do cliente: ex. `SRV-ARQ01`, `192.168.1.12`. Confira que o IP **não está em uso** (`ping` e tabela do DHCP) e está **fora da faixa do DHCP**.
- **Dimensionamento**: CPU, memória e discos (sistema em um disco, dados em outro).
- **Licença** do Windows Server e as CALs ([[windows-server]]).
- Acesso de administrador do domínio (ou alguém que ingresse por você) e a OU de servidores definida.
- Se for físico: [[raid]] criado e a [[idrac-ilo]] com IP de gerência.

## Passo a passo

1. **Instalação**
   - Windows Server **Standard**, com **Desktop Experience** (interface gráfica), a não ser que a equipe use Server Core.
   - Disco do sistema (C:) com pelo menos 80–100 GB. **Dados em outro disco** (D:).
   - Senha forte para o Administrador local, guardada **no cofre de senhas**.
2. **Drivers e firmware** (servidor físico): instale o pacote do fabricante e atualize BIOS, iDRAC/iLO e controladora.
3. **Nome do servidor**
   ```powershell
   Rename-Computer -NewName SRV-ARQ01 -Restart
   ```
4. **IP fixo e DNS** (o DNS é o **controlador de domínio**, nunca 8.8.8.8)
   ```powershell
   Get-NetAdapter
   New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 192.168.1.12 -PrefixLength 24 -DefaultGateway 192.168.1.1
   Set-DnsClientServerAddress -InterfaceAlias "Ethernet" -ServerAddresses 192.168.1.10
   ```
5. **Fuso horário e hora**: `Set-TimeZone -Id "E. South America Standard Time"`. No domínio, a hora vem do controlador de domínio.
6. **Atualizações**: rode o Windows Update até não ter mais nada e reinicie. Servidor novo entra **atualizado** em produção ([[atualizacoes-de-servidor]]).
7. **Ingressar no domínio**, já na OU de servidores ([[active-directory]]):
   ```powershell
   Add-Computer -DomainName empresa.local -OUPath "OU=Servidores,DC=empresa,DC=local" -Restart
   ```
8. **Instalar a função**:
   ```powershell
   Install-WindowsFeature -Name FS-FileServer -IncludeManagementTools
   ```
9. **Segurança**
   - Antivírus/EDR do cliente instalado, com as **exclusões** recomendadas pelo fornecedor do sistema que vai rodar ali.
   - RDP habilitado **só para o grupo de administradores** e com NLA. Nunca exposto na internet ([[rdp]]).
   - Firewall do Windows **ligado**, com o perfil de rede **Domínio**.
   - Desative ou remova o que não vai usar.
10. **Monitoramento**: instale o agente do Zabbix e cadastre o host ([[adicionar-host-zabbix]]). Confira que chegam dados de CPU, memória, disco e serviços.
11. **Backup**: inclua o servidor na rotina de [[backup]] e **faça um teste de restauração** de um arquivo antes de liberar.
12. **Documentação**: na página do cliente, registre nome, IP, função, sistema e versão, discos, quem usa, onde está a senha (no cofre, nunca no documento), IP da iDRAC e a data de entrega.
13. **Teste com o usuário**: alguém do cliente usa de verdade (abre a pasta, entra no sistema) antes de você dar por encerrado.

> [!DICA]
> Em VM, depois do passo 11, tire um **snapshot** chamado "entrega" e apague depois de alguns dias: é um ponto de volta rápido se algo der errado na primeira semana.

## Checklist

- [ ] Nome no padrão do cliente
- [ ] IP fixo fora do DHCP, com DNS apontando para o controlador de domínio
- [ ] Fuso horário e hora corretos
- [ ] Windows totalmente atualizado
- [ ] Ingressado no domínio, na OU de servidores
- [ ] Função instalada e funcionando
- [ ] Antivírus/EDR instalado, com exclusões
- [ ] RDP restrito aos administradores, firewall ligado
- [ ] Agente do Zabbix instalado e dados chegando
- [ ] No backup, com teste de restauração feito
- [ ] iDRAC/iLO configurada (se físico)
- [ ] Documentado na página do cliente (senha no cofre)
- [ ] Usuário testou e aprovou

## Se der errado

- **Não ingressa no domínio** ("não foi possível contatar um controlador de domínio"): o DNS da placa não é o DC. Confira com `ipconfig /all` e `nslookup empresa.local`.
- **Perfil de rede "Público" depois de entrar no domínio**: reinicie o serviço "Reconhecimento de Local de Rede" ou desabilite e habilite a placa.
- **Windows Update não acha nada ou dá erro**: GPO apontando para um WSUS que não existe mais, ou falta de espaço em C:.
- **IP em conflito**: alguém já usava o IP. Troque, atualize a documentação e o registro no DNS.
- **Zabbix sem dados**: porta 10050 bloqueada no firewall do Windows ou servidor errado no arquivo do agente ([[zabbix]]).
