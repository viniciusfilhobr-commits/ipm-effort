# IPM Effort

Derivado do effortless 1.72.1, © 2026 HeyCubit, licença MIT; ver LICENSE.

## Instalação

No Claude Code 2.1.275 ou mais novo, adicione o marketplace e instale o plugin nesta ordem.

```
/plugin marketplace add viniciusfilhobr-commits/ipm-effort
/plugin install ipm-esforco@ipm-esforco-local
```

Um juiz rápido (Haiku 5.5, com o seu login do Claude, sem chave) escolhe o esforço de cada mensagem,
o mais inteligente pelo menor custo. As regras do perfil em uso ajustam só os casos conhecidos. O mod também oferece
subagentes por papel, guardas, uma barra de status e o comando `/esforco`.

A tabela de modelos (`hooks/modelos-dados.ts`) traz, só para comparação de custo-benefício, modelos de fora do Claude
Code medidos em benchmarks públicos, como o GPT-6.1 Sol. A recomendação no cartão de esforço marca cada um com "(fora do
Claude Code)", e o mod nunca troca para eles.

## No chat do Claude, sem o Claude Code

O plugin só roda no Claude Code: o chat do claude.ai e a aba Chat dos apps não carregam plugins. Para o chat existe a
skill `ipm-effort`, em `chat-skill/`. Ela abre cada resposta com uma linha como
`Sugestão: esforço Medium · modelo Sonnet 5.5 · roteiro no padrão` e avisa quando vale trocar no seletor. Não troca
nada sozinha: quem troca o modelo e o esforço é você. Os perfis Auto, Roteiro, Ideias e Geral valem como no plugin.

1. Baixe o zip da versão mais recente:
   https://github.com/viniciusfilhobr-commits/ipm-effort/releases/latest/download/ipm-effort.zip
2. No claude.ai, abra Configurações → Capacidades e ligue a execução de código (as skills dependem dela).
3. Envie o zip pela tela de skills: Customize → Skills → + → Create skill → Upload a skill. Em algumas versões o
   caminho é Plugins → Add → Upload plugin. Depois ligue a skill `ipm-effort`.
4. Abra uma conversa nova e teste com pedidos variados. Quando a skill é acionada, a primeira linha da resposta é a
   sugestão; se ela não aparecer, escreva "use a skill ipm-effort".

Para fixar um perfil, escreva "perfil roteiro", "perfil ideias" ou "perfil geral"; "perfil auto" volta ao padrão.
"Sem sugestão" desliga a linha naquela conversa. O texto da skill está em `chat-skill/ipm-effort/SKILL.md`.

## Atualizações

Cada versão nova sai como release no GitHub, com o que mudou e o zip da skill do chat:
https://github.com/viniciusfilhobr-commits/ipm-effort/releases. Para ser avisado, use Watch → Custom → Releases no
repositório.

- **Claude Code:** no menu `/plugin`, em Marketplaces, ligue a atualização automática do `ipm-esforco-local`. O Claude
  Code baixa a versão nova sozinho e pede `/reload-plugins` para aplicar. Sem a atualização automática, rode
  `/plugin marketplace update ipm-esforco-local` e depois, no menu `/plugin`, Installed → ipm-esforco → Update now.
  Pelo terminal: `claude plugin update ipm-esforco@ipm-esforco-local`.
- **Chat:** a skill não se atualiza sozinha. Baixe o zip da versão mais recente (link acima) e envie de novo; se a
  versão antiga continuar na lista, remova-a.

## Perfis

Escolha no guia de configuração (primeiro passo) ou em `/esforco settings`, linha Perfil:

- **Auto** (recomendado): adivinha pelo pedido e pela pasta. A barra mostra o perfil com "auto" ao lado; um clique troca.
- **Roteiro**: roteiro de vídeo curto, carrossel e legenda longa. Sonnet 5.5 em Medium; revisão final em High; brainstorm em Low.
- **Ideias**: ganchos, pautas, títulos, legendas curtas e calendário. Sonnet 5.5 em Low; Haiku 5.5 no mecânico.
- **Geral**: sem regras da casa; o juiz decide sozinho.

Um perfil local, fora do repositório, aparece só na máquina que tem o arquivo `~/.claude/ipm-esforco/perfil-video.json`
(formato de `hooks/regras.ts`, mais `pastas`). Uma pasta pode acrescentar regras em `<raiz>/.claude/regras-esforco.json`,
que vêm antes das do perfil. `/esforco regras` mostra o que está valendo.

## Orquestração por fases

Quando o pedido é um projeto de várias fases (site, sistema, lote, migração), o juiz o marca como projeto na mesma
chamada, sem custo extra. Com a opção **Sugerir orquestração** ligada (padrão, em `/esforco settings`), o Claude recebe,
ao lado do pedido, a instrução de propor as fases antes de executar: uma sessão por fase, com o título
`<Área> · <Projeto>` e o modelo e o esforço de cada papel. Ele espera o seu ok. A barra mostra o selo "Projeto em fases"
enquanto você decide, até a primeira fase começar ou até você cancelar a proposta. Para cancelar pelo chat, responda
com uma frase curta, como “cancela”, “desista das fases” ou “cancele todas as fases do plano”. Um “não”
sozinho não cancela, porque depende da pergunta que respondeu. Perguntas, pedidos sobre outro assunto e mensagens que juntam duas instruções deixam a proposta
pendente. Pergunta que só pede informação ("como criar um site?") nunca recebe a sugestão.

| Papel | Modelo | Esforço |
| --- | --- | --- |
| Leitura e mecânico | Haiku | Low |
| Execução | Sonnet | Medium |
| Revisão, em sessão limpa | Sonnet | High |
| Decisão difícil e construção de sistema | Opus | High |

Fable nunca entra sem o seu ok. O arquivo local pode trazer um campo opcional `orquestracao` com `papeis` (a sua
tabela) e `regras` (orientações em texto); ele é validado como os outros campos, e o que estiver errado fica de fora.

Para abrir a sessão de uma fase, copie a linha inteira emitida pelo plano e cole-a sozinha na primeira linha do brief.
Por exemplo, `[fase: Design · Loja · Sonnet · Medium · plano 'aaaa11']`. Preserve o identificador da sua proposta.
O modelo pode ser `Haiku`, `Sonnet`, `Opus` ou `Fable`, com ou sem versão. Uma linha citada no meio de um texto não abre fase. Esse
nível vira a base da sessão, e o juiz só sobe quando o corpo do pedido toca dinheiro, publicação ou revisão. A barra
mostra `Fase: <Área> · <modelo> · <esforço>` e, quando um nível pedido por nome, o modo economia ou o Mín/Máx mudam o
par, o que roda de fato (`· agora Opus · Medium (economia)`). Cada fase grava o seu estado (rodando, parada ou fechada)
em `~/.claude/ipm-esforco/fases/<projeto>-<plano>/<sessão>.json`, em que `<plano>` identifica a proposta, o nome do projeto e a
pasta em que ele roda. A sessão que propôs o plano mostra a contagem, por exemplo
`IPM Effort · 4 fases · 1 rodando · 2 fechadas`, e avisa `contagem incompleta` quando um arquivo não pôde ser lido. O
vínculo de cada sessão com a fase ou com o plano fica em `~/.claude/ipm-esforco/sessoes/<sessão>.json`, e por isso
uma sessão longa não perde a fase quando o brief sai do histórico.
