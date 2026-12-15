---
id: relatorio-de-diagnostico
titulo: Modelo de relatório de diagnóstico
tipo: procedimento
categoria: gestao
nivel: intermediario
resumo: Estrutura para transformar o diagnóstico num documento que o cliente entende e aprova, com riscos, plano por fases, investimento e fontes.
sinonimos: [proposta técnica, relatório técnico, plano de melhorias, documento de diagnóstico, TCO, custo total, orçamento, resumo executivo]
tags: [gestao, documentacao, proposta]
relacionados: [diagnostico-cliente-novo, checklist-visita-tecnica, microsoft-365, computacao-em-nuvem]
---

## Quando usar

Depois do [[diagnostico-cliente-novo]], para apresentar ao responsável do cliente (que normalmente não é técnico) e ao seu gestor.

## Antes de começar

- Tenha em mãos os achados das 10 áreas com gravidade, a matriz de riscos e o plano por fases.
- Preços levantados **com fonte e data**.
- Saiba quem decide e quanto tempo essa pessoa vai dar (geralmente uns 15 minutos). Prepare as duas coisas: o **documento completo** e uma **apresentação curta**.

## Passo a passo

Monte o documento nesta ordem:

1. **Resumo executivo (1 página)**: o problema em três frases de linguagem de negócio, a tabela **pedido ou problema → causa → solução**, o investimento único e o mensal, e a recomendação principal. Quem ler só essa página precisa entender o essencial.
2. **Contexto e escopo**: cliente e porte, o que o contrato cobre e o que é projeto à parte, os critérios usados, em que o diagnóstico se baseou (fotos, planta, visita) e como os preços foram levantados.
3. **Diagnóstico do ambiente**: tabela *Área | O que encontramos | Por que importa | Gravidade*.
4. **Matriz de riscos**: probabilidade × impacto, com mitigação e fase de cada risco.
5. **Como cada recomendação foi escolhida**: tabela recomendação × critérios, e as **evoluções futuras** com custo e "quando faz sentido".
6. **Arquitetura proposta**: diagrama, tabela de redes (quem fica em cada uma e o que pode acessar), regras de firewall em português e os detalhes que importam (posição dos APs, rack U a U).
7. **Comparativo das decisões grandes**, como servidor novo ou nuvem, em 5 anos.
8. **Plano e cronograma**: fases semana a semana, quem executa, premissas, o que pode atrasar e as janelas de parada combinadas.
9. **Investimento**: único e recorrente. Cada item com quantidade, valor unitário, total e fonte. Itens sem preço público marcados como **estimativa**.
10. **Pontos a confirmar e próximos passos**: o que ainda pode mudar o desenho e os passos numerados (aprovar a Fase 0, visita técnica, cotações formais, aprovação, agenda).
11. **Fontes**: links dos fatos técnicos e jurídicos e de cada preço.

```anatomia
titulo: Comparando duas opções em 5 anos (o custo total, ou TCO)
linhas:
  - Fórmula: "[ent:Entrada] + [mes:Mensal × 60 meses] + [troca:Trocas e manutenção]"
  - Nuvem: "[ent:sem hardware] + [mes:licenças e backup × 60]"
  - Servidor: "[ent:servidor + Windows Server] + [mes:Office, antivírus, backup × 60] + [troca:discos, garantia, horas de patch]"
grupos:
  ent: Entrada | O que se paga no começo (equipamento, licenças perpétuas, instalação).
  mes: Recorrente | Assinaturas e serviços. **× 60** dá os 5 anos.
  troca: O que costuma ficar de fora | Garantia estendida, disco que queima e as horas do suporte aplicando atualização e cuidando do hardware.
rodape: Some também o que **não** aparece na nota fiscal, como o risco de o escritório parar se o único equipamento quebrar.
```

### Dicas de escrita

- **"Por que importa" em consequências**: "o escritório para", "perde até 7 dias de trabalho", "multa", e não "o sistema está em fim de vida".
- **Cada recomendação ligada a um risco ou a um pedido.** Se não responde "qual risco isso reduz?", não entra.
- **Preços**: data da pesquisa, preço à vista, a observação "sem impostos" quando a fonte informa assim, câmbio com data quando o preço é em dólar ou euro. Itens sem preço público são estimativa e pedem cotação com 2 ou 3 fornecedores. Desconfie de licença muito barata: costuma ser chave irregular.
- **Números redondos no resumo** ("cerca de"), e o detalhe na tabela de investimento.
- **Fatos com fonte**: datas de fim de suporte, leis, especificações de equipamento.
- **Não esconda o que você não sabe**: isso vai para "pontos a confirmar", com o que muda em cada resposta.
- **Nada sensível no documento**: nenhuma senha, IP público ou dado pessoal além do necessário.
- **Teste com alguém de fora**: se a pessoa entendeu o resumo sem perguntar nada, está bom.

## Checklist

- [ ] Resumo executivo cabe em uma página
- [ ] Tabela pedido → causa → solução
- [ ] Cada achado com "por que importa" e gravidade
- [ ] Matriz de riscos com mitigação e fase
- [ ] Recomendações ligadas a critérios, e evoluções futuras separadas
- [ ] Diagrama da arquitetura proposta
- [ ] Comparativo das decisões grandes em 5 anos
- [ ] Cronograma com premissas, riscos de atraso e janelas de parada
- [ ] Investimento único e mensal, com fonte e data em cada preço
- [ ] Estimativas marcadas como estimativa
- [ ] Pontos a confirmar e próximos passos
- [ ] Nenhuma senha ou dado sensível no documento
- [ ] Apresentação curta pronta

## Se der errado

- **O cliente se perdeu nos detalhes técnicos**: volte para o resumo executivo e para a matriz de riscos. O detalhe é para quem vai executar.
- **O preço mudou entre o relatório e a aprovação**: é para isso que existe a data em cada preço. Atualize as cotações formais antes da proposta comercial.
- **Pediram para cortar custos**: corte pelas evoluções futuras e pelo ritmo das fases. Nunca corte algo do "agir já" sem registrar, por escrito, que o cliente aceitou aquele risco.
