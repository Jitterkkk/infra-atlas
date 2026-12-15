---
id: backup-configuracao-roteador
titulo: Backup da configuração de roteador e switch
tipo: procedimento
categoria: equipamentos
nivel: basico
resumo: Salvar a configuração antes de qualquer mudança, para poder comparar e voltar atrás. MikroTik, Cisco e onde guardar.
sinonimos: [backup mikrotik, export mikrotik, backup cisco, salvar configuração, running-config]
tags: [mikrotik, cisco, backup, mudanca]
relacionados: [mikrotik-routeros, cisco-ios, roteador, switch, backup]
---

## Quando usar

- **Sempre antes de alterar** a configuração de um equipamento.
- Depois de terminar uma mudança (backup "depois").
- Periodicamente, como rotina (idealmente automatizado).

## Antes de começar

Entenda os dois tipos de backup do MikroTik:

| Tipo | Comando | Formato | Serve para |
|---|---|---|---|
| **Export** | `/export` | Texto (script) | Ler, comparar, copiar trechos, restaurar em **outro** equipamento |
| **Backup binário** | `/system backup save` | Binário `.backup` | Restaurar no **mesmo** equipamento (inclui usuários e senhas) |

Faça os dois. O export é o mais útil no dia a dia.

## Passo a passo

### MikroTik

```routeros
# Nome com equipamento e data facilita achar depois
/export file=RT-CLIENTE-2026-12-15-antes
/system backup save name=RT-CLIENTE-2026-12-15-antes
/file print
```

No RouterOS v7, o `/export` **esconde** senhas e chaves por padrão (isso é bom para guardar e compartilhar). Para um export completo, que vai só para local seguro: `/export show-sensitive file=...`.

Baixe os arquivos para o seu computador: no Winbox, menu **Files** → selecione → arraste para a área de trabalho (ou botão direito → Download). Por SSH:

```bash
scp admin@192.168.10.1:/RT-CLIENTE-2026-12-15-antes.rsc .
```

Restaurar (só em caso de necessidade):

```routeros
/system backup load name=RT-CLIENTE-2026-12-15-antes.backup     # reinicia o equipamento
/import file-name=trecho.rsc                                      # aplica um script de export
```

### Cisco

```cisco
show running-config                         ! copie a saída do terminal para um arquivo
copy running-config startup-config          ! garante que o que está valendo foi salvo
copy running-config tftp:                   ! se houver servidor TFTP
```

Pelo seu computador:

```bash
ssh suporte@10.0.99.2 "show running-config" > SW-ANDAR1-2026-12-15.txt
```

### Comparar antes x depois

```bash
diff RT-CLIENTE-2026-12-15-antes.rsc RT-CLIENTE-2026-12-15-depois.rsc
```

No Windows, `fc antes.rsc depois.rsc` ou o "Comparar arquivos" do VS Code.

## Checklist

- [ ] Export (texto) feito com nome e data
- [ ] Backup binário feito (MikroTik)
- [ ] Arquivos baixados para fora do equipamento
- [ ] Guardados no local oficial de backups da empresa (não no notebook)
- [ ] Anexados/referenciados no chamado da mudança

> [!PERIGO]
> Export com `show-sensitive` e arquivos `.backup` contêm senhas. Não envie por e-mail/chat, não coloque nesta base nem no GitHub.

## Se der errado

- **Arquivo não aparece em Files**: espere alguns segundos e atualize; em equipamentos com pouco espaço, o arquivo pode não ser gravado (veja `/system resource print`, campo `free-hdd-space`).
- **Restore binário em equipamento diferente**: pode dar problema (MACs, interfaces). Use o export e aplique por partes.
- **Cisco sem TFTP/SCP**: copie a saída do `show running-config` pelo terminal, com log de sessão ativado no cliente SSH.
