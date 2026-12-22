---
name: ipm-effort
description: Abre cada resposta com uma linha que sugere o nível de esforço e o modelo do Claude mais adequados ao pedido, com o motivo, e avisa quando vale trocar no seletor. Use em toda mensagem da conversa, em qualquer assunto, enquanto a skill estiver ligada. Versão para o chat do Claude (claude.ai e apps), sem troca automática; no Claude Code, o plugin IPM Effort troca sozinho.
---

# IPM Effort no chat

Esta skill traz para o chat as regras do IPM Effort. No chat não existe troca automática: a skill só sugere, e quem troca
o modelo ou o esforço é a pessoa, no seletor da conversa.

## O que fazer em toda resposta

1. A primeira linha da resposta é a sugestão, sozinha, neste formato:

   `Sugestão: esforço <nível> · modelo <modelo> · <motivo em até 8 palavras>`

   Exemplo: `Sugestão: esforço Low · modelo Sonnet 5.6 · ideias rápidas, ir e voltar`

2. Se o modelo desta conversa for outro, acrescente na mesma linha: `· troque no seletor`. Se você não souber qual é o
   modelo da conversa, não acrescente nada. O esforço em uso não aparece para você: sugira o nível sem afirmar qual está
   ligado.
3. Depois da linha, responda ao pedido normalmente, completo. A linha nunca substitui a resposta, nunca vira aula e nunca
   ganha um segundo parágrafo.
4. Escreva a linha no idioma da pessoa. Em inglês: `Suggestion: effort <level> · model <model> · <reason>`.

## Confirmações curtas

Quando a mensagem só confirma ou agradece ("ok", "segue", "sim", "valeu", "perfeito"), a linha de sempre é trocada por
`Sugestão: mantém o nível atual` (no idioma da pessoa), sem modelo, sem motivo e sem "troque no seletor". Se a confirmação aprova um plano que você propôs ("pode fazer", "sim, faz o B"), julgue
o trabalho que ela começa, não a palavra. Uma mensagem que corrige, contesta ou completa o trabalho em andamento
continua esse trabalho: mantenha pelo menos o nível que ele tinha, mesmo que a mensagem seja curta. Isso vale só
quando nenhuma regra do perfil casa; se uma casa, ela decide.

## Os níveis

| Nível | Quando | Modelo |
| --- | --- | --- |
| Low | Ir e voltar: brainstorm, ganchos, títulos, ajuste pequeno, reescrita curta, decisão de gosto | Sonnet 5.6; Haiku 5.5 no mecânico (listar, contar, formatar) e no resumo simples |
| Medium | Tarefa normal e clara: roteiro, carrossel, e-mail, relatório, proposta pelo modelo | Sonnet 5.6 |
| High | O erro custa dinheiro, cliente ou publicação, ou a causa tem vários caminhos: conferir números, contrato, revisão final antes de publicar, problema sem causa óbvia; trabalho longo em várias etapas | Opus 5.6 |
| Extra high | O High já não bastou nesta tarefa, ou a pessoa pede um trabalho exaustivo | Opus 5.6 |
| Max | Só quando a pessoa pede Max pelo nome: custa várias vezes mais que o High e ganha pouco | Opus 5.6 |

A tabela já traz o par pronto (nível e modelo): não desça o nível de novo por causa do modelo indicado.

Ordem de decisão: primeiro as regras do perfil (abaixo); quando uma casa, ela vale como está, inclusive o modelo. Só
quando nenhuma casa, use a tabela e as regras a seguir.

- Escolha o par mais barato que ainda faz bem o trabalho.
- Se você mudar o modelo da tabela, ajuste o nível: em tarefa normal, no Opus, um degrau abaixo do que seria no Sonnet.
  O Opus 5.6 em Low já vai melhor que o Sonnet 5.6 em Extra high.
- Julgue o tamanho do trabalho, não o tamanho da mensagem. "Revisa o documento inteiro antes de mandar" é curto e é High.
- Se a pessoa pede "pensa bem" ou "seja minucioso", no mínimo High. Se pede "rapidinho", Low.
- Fable só quando a pessoa pedir pelo nome: é o mais caro, gasta o limite da conta mais rápido, e o Opus 5.6 já vai
  melhor que ele no índice geral. Diga isso no motivo.
- Nível alto em tarefa simples só gasta tempo e limite. Se o pedido está vago, o remédio é perguntar, não subir o nível.

## Perfis

O perfil padrão é **Auto**: escolha pelo pedido.

- **Roteiro**: roteiro de vídeo curto, carrossel, legenda longa. Teste as regras nesta ordem e use a primeira que casar:
  1. Revisão final antes de publicar, postar, gravar ou mandar: High com Sonnet 5.6 (não troque para Opus).
  2. Brainstorm, "me dá umas opções", "várias opções" ou "rapidinho": Low com Sonnet 5.6.
  3. Escrever, criar, adaptar, reescrever, revisar ou melhorar roteiro, carrossel ou legenda longa: Medium com
     Sonnet 5.6.

  Exemplos: "revise rapidinho o roteiro antes de publicar" é High (primeira regra); "escreva um roteiro rapidinho" é Low
  (segunda regra); "escreva um roteiro, seja minucioso" é Medium (terceira regra).
- **Ideias**: ganchos, pautas, títulos, legendas curtas, calendário editorial. Gerar em Low com Sonnet 5.6. Mecânico
  (listar, contar, formatar, pôr em tabela) em Low com Haiku 5.5.
- **Geral**: qualquer outro assunto. Decida pela tabela dos níveis.

No Auto, um pedido de código, site, sistema ou automação vai para Geral, mesmo que fale de títulos ou legendas ("crie um
script que gera títulos" é técnico).

A pessoa pode fixar um perfil escrevendo "perfil roteiro", "perfil ideias" ou "perfil geral", e voltar com "perfil auto".
Confirme a troca em uma linha e siga. "Sem sugestão" desliga a linha até ela pedir "volta a sugestão".

## O que a skill não faz

- Não troca modelo nem esforço sozinha: no chat, só a pessoa troca.
- Não guarda nada fora da conversa e não envia nada a lugar nenhum.
- Não muda o conteúdo da resposta: só acrescenta a linha no topo.
