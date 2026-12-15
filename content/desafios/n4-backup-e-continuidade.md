---
id: n4-backup-e-continuidade
titulo: Backup, ransomware e energia
tipo: desafio
nivel: 4
ordem: 2
categoria: seguranca
resumo: O que faz um cliente sobreviver a um ataque, a um disco queimado ou a uma queda de luz longa.
relacionados: [backup, ransomware, nobreak]
---

```questao
tipo: escolha
pergunta: O que diz a regra 3-2-1 de backup?
certa: Ter 3 cópias dos dados, em 2 tipos de mídia diferentes, com 1 cópia fora do escritório
erradas:
  - Fazer 3 backups por dia, 2 por semana e 1 por mês
  - Ter 3 HDs, 2 servidores e 1 nobreak
  - Guardar por 3 anos, testar a cada 2 meses e trocar a mídia a cada ano
explicacao: Hoje se fala em **3-2-1-1-0**, que soma 1 cópia offline ou imutável e 0 erros no teste de restauração. Ver [[backup]].
revisar: [backup]
```

```questao
tipo: escolha
pergunta: O backup roda toda noite num HD externo que fica sempre ligado no servidor. Chega um ransomware. O que acontece com o backup?
certa: Provavelmente é criptografado junto, porque o ransomware enxerga o HD como mais uma unidade
erradas:
  - Fica seguro porque o HD é externo
  - Fica seguro porque o backup roda à noite
  - Nada, ransomware não ataca backups
explicacao: Hoje o [[ransomware]] procura e destrói backups de propósito antes de criptografar. Cópia sempre conectada não protege. Precisa de rodízio (um HD fora do escritório) e de uma cópia imutável na nuvem. Ver [[backup]].
revisar: [backup, ransomware]
```

```questao
tipo: associar
pergunta: Ligue cada termo ao significado.
pares:
  - [RPO, Quanto de dados dá para perder (o tempo desde o último backup)]
  - [RTO, Quanto tempo dá para ficar parado até tudo voltar]
  - [Cópia imutável, Ninguém consegue apagar nem alterar por um período]
  - [Teste de restauração, A única prova de que o backup funciona]
explicacao: Backup diário dá RPO de até 24 horas. Se o cliente não aceita perder um dia de trabalho, precisa de backups mais frequentes. Ver [[backup]].
revisar: [backup]
```

```questao
tipo: ordem
pergunta: Uma máquina amanheceu com os arquivos criptografados. Coloque a resposta ao incidente na ordem.
itens:
  - Isolar a máquina da rede (tirar o cabo ou o Wi-Fi), sem desligar
  - Proteger os backups (desconectar e conferir se estão íntegros)
  - Descobrir e fechar a porta de entrada do ataque
  - Restaurar os dados a partir de uma cópia limpa
explicacao: Isolar para o espalhamento. Proteger os backups garante que ainda existe saída. Restaurar antes de fechar a porta de entrada é convidar o atacante a voltar. Ver [[ransomware]].
revisar: [ransomware]
```

```questao
tipo: escolha
pergunta: Por que **não** desligar na hora a máquina com ransomware?
certa: Desligar apaga da memória pistas que ajudam a investigar, e isolar da rede já interrompe o espalhamento
erradas:
  - Porque o ransomware se apaga sozinho se a máquina ficar ligada
  - Porque desligar estraga o HD
  - Porque o Windows não deixa desligar
explicacao: Tirar o cabo de rede resolve o urgente (parar de se espalhar) sem perder o que está na memória. Ver [[ransomware]].
revisar: [ransomware]
```

```questao
tipo: escolha
pergunta: Depois de toda queda de energia longa, alguém precisa ir ligar o servidor no botão. O que resolve?
certa: Configurar a BIOS para religar quando a energia voltar (por exemplo, Restore on AC Power Loss em Power On)
erradas:
  - Trocar o nobreak por um maior
  - Desativar a hibernação do Windows
  - Ligar o servidor direto na tomada
explicacao: Quem religa é a BIOS. Junto com isso, o software do [[nobreak]] deve desligar o servidor com segurança antes da bateria acabar e, se possível, desligar as saídas do nobreak, para o servidor "ver" a energia voltar.
revisar: [nobreak]
```

```questao
tipo: multipla
pergunta: O cliente diz que "tem backup". Quais perguntas mostram se ele está protegido de verdade?
certas:
  - Quando foi o último teste de restauração?
  - Alguma cópia fica fora do escritório ou desconectada?
  - Alguém recebe aviso quando o backup falha?
erradas:
  - Qual a marca do HD externo?
  - Quantos anos de garantia o servidor ainda tem?
explicacao: Backup que nunca foi restaurado, que fica sempre ligado e que falha sem ninguém saber é só uma sensação de segurança. Ver [[backup]].
revisar: [backup]
```
