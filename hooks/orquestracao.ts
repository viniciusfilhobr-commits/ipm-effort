// IPM Effort: orquestração por fases. Funções puras, sem `$`: o
// register.tsx lê a conversa, os arquivos e a configuração e chama estas.
//
// 1. O juiz Haiku que já roda a cada mensagem marca `projeto` quando o pedido parece um projeto de várias fases. Pedido
//    rápido (pergunta, ajuste, poucos comandos) nunca recebe a sugestão. Sem o juiz (regra, nível fixo, falha), vale a
//    leitura pelas palavras.
// 2. Com a opção ligada, o mod pede ao Claude da conversa que proponha as fases, o título de cada sessão
//    (`<Área> · <Projeto>`) e o modelo e o esforço de cada uma, e que espere o ok antes de abrir as sessões.
// 3. A tabela de papéis do código é genérica. Uma tabela própria só vem do arquivo local do usuário (campo
//    `orquestracao`), validada como os demais campos.
// 4. A sessão de uma fase começa com `[fase: <Área> · <Projeto> · <modelo> · <esforço>]`: esse nível é a base, e o juiz
//    só sobe quando o pedido casa com uma regra de risco (dinheiro, publicação ou revisão).
// 5. Cada fase grava o próprio estado num arquivo; a sessão que orquestra lê a pasta do projeto e conta.
import { ESFORCOS, MODELOS, normalizar, type Esforco, type Modelo } from './regras'

// ---------- Tabela de papéis ----------

export interface LinhaPapel {
  papel: string
  modelo: Modelo
  esforco: Esforco
}

/** A tabela pública: genérica, igual em todas as máquinas. */
export const TABELA_PAPEIS: readonly LinhaPapel[] = [
  { papel: 'Leitura e mecânico', modelo: 'haiku', esforco: 'low' },
  { papel: 'Execução', modelo: 'sonnet', esforco: 'medium' },
  { papel: 'Revisão, em sessão limpa', modelo: 'opus', esforco: 'medium' },
  { papel: 'Decisão difícil e construção de sistema', modelo: 'opus', esforco: 'high' },
]

export const ROTULO_MODELO: Record<Modelo, string> = { haiku: 'Haiku', sonnet: 'Sonnet', opus: 'Opus', fable: 'Fable' }
export const ROTULO_ESFORCO: Record<Esforco, string> = { low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra high', max: 'Max' }

// ---------- O campo local (opcional) ----------

/** O campo `orquestracao` do arquivo local: uma tabela própria de papéis e orientações extras, em texto. */
export interface OrquestracaoLocal {
  papeis?: LinhaPapel[]
  regras?: string[]
}

export const LIMITES_LOCAL = { papeis: 12, regras: 20, papel: 80, regra: 300 } as const

const texto = (v: unknown, max: number): v is string => typeof v === 'string' && v.trim() !== '' && v.trim().length <= max
const papelValido = (v: unknown): v is LinhaPapel => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  const p = v as Record<string, unknown>
  return texto(p.papel, LIMITES_LOCAL.papel) && MODELOS.includes(p.modelo as Modelo) && ESFORCOS.includes(p.esforco as Esforco)
}

/** Lê o campo `orquestracao`; o que estiver errado fica de fora, e nada válido devolve `undefined`. */
export function lerOrquestracaoLocal(valor: unknown): OrquestracaoLocal | undefined {
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return undefined
  const j = valor as Record<string, unknown>
  const papeis = Array.isArray(j.papeis)
    ? j.papeis.filter(papelValido).slice(0, LIMITES_LOCAL.papeis).map(p => ({ papel: p.papel.trim(), modelo: p.modelo, esforco: p.esforco }))
    : []
  const regras = Array.isArray(j.regras)
    ? j.regras.filter((r): r is string => texto(r, LIMITES_LOCAL.regra)).slice(0, LIMITES_LOCAL.regras).map(r => r.trim())
    : []
  if (!papeis.length && !regras.length) return undefined
  return { ...(papeis.length ? { papeis } : {}), ...(regras.length ? { regras } : {}) }
}

/** Problemas do campo `orquestracao`, em português, para o `/esforco regras`. Vazio = tudo certo ou ausente. */
export function validarOrquestracao(valor: unknown): string[] {
  if (valor === undefined) return []
  if (!valor || typeof valor !== 'object' || Array.isArray(valor)) return ['orquestracao: precisa ser um objeto com papeis e regras']
  const j = valor as Record<string, unknown>
  const erros: string[] = []
  if (j.papeis !== undefined && !Array.isArray(j.papeis)) erros.push('orquestracao.papeis: precisa ser uma lista')
  if (Array.isArray(j.papeis)) {
    j.papeis.forEach((p, i) => {
      if (!papelValido(p)) erros.push(`orquestracao.papeis[${i}]: precisa de papel (texto até ${LIMITES_LOCAL.papel}), modelo e esforço válidos`)
    })
    if (j.papeis.length > LIMITES_LOCAL.papeis) erros.push(`orquestracao.papeis: só os ${LIMITES_LOCAL.papeis} primeiros valem`)
  }
  if (j.regras !== undefined && !Array.isArray(j.regras)) erros.push('orquestracao.regras: precisa ser uma lista de textos')
  if (Array.isArray(j.regras)) {
    j.regras.forEach((r, i) => {
      if (!texto(r, LIMITES_LOCAL.regra)) erros.push(`orquestracao.regras[${i}]: precisa ser um texto de até ${LIMITES_LOCAL.regra} caracteres`)
    })
    if (j.regras.length > LIMITES_LOCAL.regras) erros.push(`orquestracao.regras: só as ${LIMITES_LOCAL.regras} primeiras valem`)
  }
  return erros
}

// ---------- Projeto ou pedido rápido ----------

const VERBO_CONSTRUIR = /\b(mont[aeo]r?|cri[aeo]r?|constru(?:a|i|ir|ido)|constroi|desenvolv[aeo]r?|fa(?:z|ca|zer)|ger[aeo]r?|build|planej[aeo]r?|produz(?:a|ir)?|lanc[aeo]r?|refaz(?:er)?|redesenh[aeo]r?)\b/
const OBJETO_PROJETO = /\b(sites?|landing(?: pages?)?|sistemas?|apps?|aplicativos?|painel|paineis|dashboards?|plataformas?|mods?|plugins?|extens(?:ao|oes)|lojas?|campanhas?|lotes?|cursos?|series?|migrac(?:ao|oes)|integrac(?:ao|oes)|automac(?:ao|oes))\b/
const LOTE = /\blote de \d+|\b\d+ (videos?|pecas?|posts?|carrosseis|reels?|artes?|paginas?|telas?)\b/
const FASES = /\b(em|por|varias|muitas|diversas) (fases|etapas)\b/
const AJUSTE = /^(ajust|corrij|corrig|troc|mud|renomei|tir|remov|apag|aument|diminu|coloc|bot)\w*\b/
/** Um pedido de construção: o imperativo no começo de uma frase ("crie", "faz", "monta"), o desejo com infinitivo
 * ("quero construir", "vamos montar") ou o pedido educado ("consegue montar…?", "pode criar…?"). */
const VERBO_INF = '(?:montar|criar|construir|desenvolver|fazer|gerar|planejar|produzir|lancar|refazer|redesenhar|build|create|make)'
const IMPERATIVO = new RegExp(
  '(?:^|[.!;:\\n]\\s*|\\b(?:por favor|agora|entao)\\s+)(?:mont[ae]|cri[ae]|construa|constroi|desenvolv[ae]|fa(?:z|ca)|ger[ae]|planej[ae]|produza|lanc[ae]|refa(?:z|ca)|redesenh[ae]|build|create|make)\\b' +
  `|\\b(?:quero|queria|preciso|precisamos|vamos|bora)\\s+(?:que (?:voce )?)?(?:${VERBO_INF}|monte|crie|construa|desenvolva|faca|gere|planeje|produza|lance|refaca|redesenhe)\\b` +
  `|\\b(?:voce )?(?:pode|poderia|consegue|conseguiria|could you|can you)\\s+(?:me\\s+)?${VERBO_INF}\\b`,
)
/** Uma pergunta que pede informação: começa por palavra interrogativa, ou termina em "?" sem pedir que se construa. */
const INTERROGATIVA = /^(?:e |mas )?(como|o que|oq|qual|quais|por ?que|pq|quando|onde|quanto|quantos|quantas|sera que|e possivel|da pra|da para|existe|existem|vale a pena|how|what|why|which|when|where|is it|can i|should i)\b/

/** Pergunta que pede informação ("como criar um site?"): explicar não é abrir um projeto. */
export function ehPerguntaInformativa(pedido: string): boolean {
  const t = normalizar(pedido).trim()
  return INTERROGATIVA.test(t) || (/\?\s*$/.test(t) && !IMPERATIVO.test(t))
}

/** Pergunta informativa ou ajuste curto: nunca recebe a sugestão. O tamanho sozinho não veta ("crie um app"). */
export function ehPedidoRapido(pedido: string): boolean {
  const t = normalizar(pedido).trim()
  if (!t) return true
  if (ehPerguntaInformativa(pedido)) return true
  if (AJUSTE.test(t) && t.length <= 90 && !LOTE.test(t)) return true
  return false
}

/** A leitura pelas palavras, usada quando o juiz não respondeu: só um pedido de construção afirmativo conta. */
export function pareceProjeto(pedido: string): boolean {
  const t = normalizar(pedido)
  if (ehPedidoRapido(pedido)) return false
  return LOTE.test(t) || FASES.test(t) || (IMPERATIVO.test(t) && VERBO_CONSTRUIR.test(t) && OBJETO_PROJETO.test(t))
}

/** Só o juiz marca projeto, e pedido rápido nunca é: sem a marca (nível fixo, juiz fora do ar ou resposta sem o
 * campo), a sugestão não entra. As palavras sozinhas ("explique o processo em fases") não bastam. */
export function decidirProjeto(doJuiz: boolean | undefined, pedido: string): boolean {
  if (encerraProposta(pedido) || negativaIsolada(pedido) || ehPedidoRapido(pedido)) return false
  return doJuiz === true
}

const OBJETOS_DO_CANCELAMENTO = new Set(['o plano', 'a proposta', 'as fases', 'essas fases', 'todas as fases', 'todas as fases do plano'])
const OBJETOS_DA_DESISTENCIA = new Set(['do plano', 'da proposta', 'das fases', 'dessas fases', 'de todas as fases', 'de todas as fases do plano'])

/** "não" e "não quero" sozinhos: não cancelam a proposta (dependem da pergunta) e nunca abrem uma nova. */
export function negativaIsolada(pedido: string): boolean {
  const texto = normalizar(pedido).trimEnd().replace(/[.!]+$/, '').trim().replace(/\s+/g, ' ')
  return texto === 'nao' || texto === 'nao quero'
}

/** O cancelamento é persistente. Só uma resposta inteira com verbo e objeto conhecidos encerra a proposta. */
export function encerraProposta(pedido: string): boolean {
  const texto = normalizar(pedido).trimEnd().replace(/[.!]+$/, '').trim().replace(/\s+/g, ' ')
  if (texto.split(' ').length > 8) return false
  // "não" e "não quero" sozinhos dependem da pergunta que responderam: não cancelam.
  if (texto.startsWith('nao quero ')) return OBJETOS_DO_CANCELAMENTO.has(texto.slice('nao quero '.length))

  const prefixo = 'quero que voce '
  const indireto = texto.startsWith(prefixo)
  const comando = indireto ? texto.slice(prefixo.length) : texto
  const [verbo = '', ...resto] = comando.split(' ')
  if (indireto && (resto.length === 0 || !['cancele', 'esqueca', 'desista'].includes(verbo))) return false

  const objeto = resto.join(' ')
  if (['cancela', 'cancele', 'esquece', 'esqueca'].includes(verbo)) {
    return !objeto || OBJETOS_DO_CANCELAMENTO.has(objeto)
  }
  if (['desista', 'desiste', 'desisto'].includes(verbo)) {
    return !objeto || OBJETOS_DA_DESISTENCIA.has(objeto)
  }
  return false
}

/**
 * O selo de projeto depois de um pedido: aparece com a sugestão e fica enquanto a pessoa decide (o "ok", uma
 * pergunta sobre o plano), até a primeira fase gravar estado ou até a pessoa encerrar a proposta.
 */
export function seloDepoisDoPedido(anterior: boolean, sugerido: boolean, pedido: string): boolean {
  if (sugerido) return true
  if (encerraProposta(pedido)) return false
  return anterior
}

// ---------- A instrução de proposta ----------

export const SELO_PROJETO = 'Projeto em fases'

/** O que entra ao lado do pedido para o Claude da conversa (a pessoa não vê). */
export function instrucaoOrquestracao(local?: OrquestracaoLocal, proposta?: string): string {
  const marca = proposta ? ` · plano '${proposta}'` : ''
  const tabela = local?.papeis?.length ? local.papeis : TABELA_PAPEIS
  const linhas = tabela.map(p => `- ${p.papel}: ${ROTULO_MODELO[p.modelo]} · ${ROTULO_ESFORCO[p.esforco]}`)
  return [
    'IPM Effort · orquestração por fases. Este pedido parece um projeto de várias fases. Antes de executar:',
    '1. Proponha o plano: as fases, o objetivo de cada uma e o que conta como pronto.',
    '2. Dê a cada fase uma sessão com o título `<Área> · <Projeto>` (exemplo: `Design · Site da loja`).',
    '3. Diga o modelo e o esforço de cada fase pela tabela abaixo.',
    '4. Espere o ok da pessoa. Só depois abra as sessões, uma por fase. Cada brief começa pela linha',
    `   \`[fase: <Área> · <Projeto> · <modelo> · <esforço>${marca}]\`, e mostre essas linhas no plano.`,
    'Esta sessão fica como orquestradora: acompanha os retornos e confere o resultado de cada fase.',
    'Papel → modelo e esforço:',
    ...linhas,
    'O Fable nunca entra sem aviso e sem o ok da pessoa.',
    ...(local?.regras?.length ? ['Orientações locais:', ...local.regras.map(r => `- ${r}`)] : []),
  ].join('\n')
}

// ---------- A linha da fase ----------

export interface Fase {
  area: string
  projeto: string
  modelo: Modelo
  esforco: Esforco
  /** O id da proposta que abriu a fase (`plano <id>` no cabeçalho): dois planos com o mesmo nome não se misturam. */
  proposta?: string
}

// Cada campo numa linha só: nada de `]`, separador, quebra de linha nem caractere de controle.
const CAMPO = '([^\\]·|\\u0000-\\u001f\\u007f]+?)'
const SEP = '\\s*[·|]\\s*'
const CORPO_FASE = `\\[fase:\\s*${CAMPO}${SEP}${CAMPO}${SEP}${CAMPO}${SEP}${CAMPO}(?:${SEP}plano\\s+('?)([a-z0-9]{4,12})\\5)?\\s*\\]`
/** O cabeçalho do brief: a primeira linha com conteúdo é a linha da fase inteira, e nada mais. */
const CABECALHO_FASE = new RegExp(`^[ \\t]*${CORPO_FASE}[ \\t]*$`, 'i')
/** Uma linha do plano: a linha da fase dentro de uma linha da resposta (lista, código, citação). */
const LINHA_PLANO = new RegExp(CORPO_FASE, 'gi')
const TAMANHO_CAMPO = 80

/** Só os modelos suportados, com ou sem versão: `Opus`, `Opus 5.6`, `claude-opus-5-6`. */
const MODELO_ESTRITO = /^(?:claude[ -])?(haiku|sonnet|opus|fable)(?:[ -]\d+(?:[.,-]\d+)?)?$/
function modeloDe(v: string): Modelo | undefined {
  const m = MODELO_ESTRITO.exec(normalizar(v).trim())
  return m ? (m[1] as Modelo) : undefined
}

function esforcoDe(v: string): Esforco | undefined {
  const t = normalizar(v).replace(/[\s_-]+/g, '')
  if (ESFORCOS.includes(t as Esforco)) return t as Esforco
  const pt: Record<string, Esforco> = { baixo: 'low', medio: 'medium', alto: 'high', extrahigh: 'xhigh', extraalto: 'xhigh', maximo: 'max' }
  return pt[t]
}

const espacos = (v: string) => v.trim().replace(/\s+/g, ' ')
function faseDe(m: RegExpExecArray | RegExpMatchArray): Fase | undefined {
  const [area, projeto] = [espacos(m[1]), espacos(m[2])]
  const modelo = modeloDe(m[3])
  const esforco = esforcoDe(m[4])
  if (!modelo || !esforco || !area || !projeto || area.length > TAMANHO_CAMPO || projeto.length > TAMANHO_CAMPO) return undefined
  const proposta = m[6]?.toLowerCase()
  return proposta ? { area, projeto, modelo, esforco, proposta } : { area, projeto, modelo, esforco }
}

/** As linhas `[fase: …]` válidas de um plano, cada uma dentro de uma linha do texto. */
/** Quebra de linha do Windows (`\r\n`) e do Mac antigo (`\r`) vira `\n` antes de ler. */
const linhasDe = (texto: string) => texto.replace(/\r\n?/g, '\n').split('\n')

export function linhasDeFase(textoLivre: string): Fase[] {
  const out: Fase[] = []
  for (const linha of linhasDe(textoLivre)) for (const m of linha.matchAll(LINHA_PLANO)) {
    const f = faseDe(m)
    if (f) out.push(f)
  }
  return out
}

/** O app abre a sessão de uma fase com o contexto na frente do brief: `Background (from the session that started
 * this one):`, o texto de fundo, e uma linha `Task:` (uma só) antes do brief. Só esse envelope sai, e só quando a mensagem
 * começa por ele (depois de lembretes do app, se houver); o brief que vem depois continua tendo de começar pela linha da fase. */
const ENVELOPE_INICIO = /^\s*Background \(from the session that started this one\):[ \t]*$/
const ENVELOPE_TAREFA = /^\s*Task:[ \t]*$/
// Cada lembrete fecha antes de outro abrir: um lembrete sem fechamento não se apoia no fechamento do seguinte.
const LEMBRETES_NO_INICIO = /^(?:\s*<system-reminder>(?:(?!<system-reminder>)[\s\S])*?<\/system-reminder>)+/
export function semEnvelopeDoApp(textoLivre: string): string {
  // Com sessões ligadas, o app ainda põe lembretes (`<system-reminder>…`) antes do envelope; só os do começo saem.
  const semLembretes = textoLivre.replace(LEMBRETES_NO_INICIO, '')
  if (semLembretes !== textoLivre) {
    const resto = semEnvelopeDoApp(semLembretes)
    return resto === semLembretes ? textoLivre : resto
  }
  const linhas = linhasDe(textoLivre)
  const i = linhas.findIndex(l => l.trim() !== '')
  if (i < 0 || !ENVELOPE_INICIO.test(linhas[i])) return textoLivre
  // Uma linha `Task:` só: com duas ou mais, não se sabe qual abre o pedido, e a mensagem fica como veio (sem fase).
  const tarefas = linhas.flatMap((l, j) => (j > i && ENVELOPE_TAREFA.test(l) ? [j] : []))
  return tarefas.length !== 1 ? textoLivre : linhas.slice(tarefas[0] + 1).join('\n')
}

/** O cabeçalho do brief: só a primeira linha com conteúdo, e só se ela for a linha da fase inteira. */
export function lerLinhaFase(textoLivre: string): Fase | undefined {
  const primeira = linhasDe(semEnvelopeDoApp(textoLivre)).find(l => l.trim() !== '')
  const m = primeira ? CABECALHO_FASE.exec(primeira) : null
  return m ? faseDe(m) : undefined
}

/** O pedido sem o cabeçalho da fase: risco e nível pedido por nome se leem só no corpo. */
export function semLinhaFase(textoLivre: string): string {
  if (!lerLinhaFase(textoLivre)) return textoLivre
  const linhas = linhasDe(semEnvelopeDoApp(textoLivre))
  const i = linhas.findIndex(l => l.trim() !== '')
  return linhas.slice(i + 1).join('\n')
}

type Mensagem = { role: string; text: string }

/** A fase da sessão: o cabeçalho da primeira mensagem da pessoa (o brief com que a sessão foi aberta). */
export function faseDaSessao(mensagens: readonly Mensagem[]): Fase | undefined {
  const primeira = mensagens.find(m => m.role === 'user')
  return primeira ? lerLinhaFase(primeira.text) : undefined
}

/** O par que está rodando de fato, quando difere da base, e por quê (pedido por nome, economia, configurações). */
export interface ParEfetivo {
  modelo: Modelo
  esforco: Esforco
  motivo: string
}

/** `Fase: Design · Sonnet · Medium`, para o rodapé; com outro par rodando, `… · agora Sonnet · Medium (economia)`. */
export function rotuloFase(f: Fase, efetivo?: ParEfetivo): string {
  const base = `Fase: ${f.area} · ${ROTULO_MODELO[f.modelo]} · ${ROTULO_ESFORCO[f.esforco]}`
  if (!efetivo || (efetivo.modelo === f.modelo && efetivo.esforco === f.esforco)) return base
  return `${base} · agora ${ROTULO_MODELO[efetivo.modelo]} · ${ROTULO_ESFORCO[efetivo.esforco]} (${efetivo.motivo})`
}

// ---------- Risco: o único caso em que o juiz sobe o nível da fase ----------

export type Risco = 'dinheiro' | 'publicacao' | 'revisao'
export const RISCOS: readonly { risco: Risco; quando: RegExp }[] = [
  { risco: 'dinheiro', quando: /\b(precos?|orcamentos?|pagamentos?|pagar|cobranc\w*|cobrar|faturas?|nota fiscal|pix|contratos?|reembols\w*|financeir\w*)\b|r\$/ },
  { risco: 'publicacao', quando: /\b(publi(?:ca|car|que|cacao|cado)|postar|poste|deploy|no ar|lancamento|producao|enviar (?:ao|pro|para o) cliente|entregar (?:ao|pro|para o) cliente|push)\b/ },
  { risco: 'revisao', quando: /\b(revis(?:ar|e|ao|a|ando)|auditori\w*|audit(?:ar|e)|confer(?:ir|e|ira)|confira|validar|valide)\b/ },
]

const ROTULO_RISCO: Record<Risco, string> = { dinheiro: 'dinheiro', publicacao: 'publicação', revisao: 'revisão' }

/** O risco que o pedido toca, ou nada. */
export function riscoDoPedido(pedido: string): Risco | undefined {
  const t = normalizar(pedido)
  return RISCOS.find(r => r.quando.test(t))?.risco
}

/** O esforço numa sessão de fase: a base do papel; o juiz só sobe, e só quando o pedido toca um risco. */
export function esforcoNaFase(fase: Fase, pedido: string, doJuiz?: Esforco): { esforco: Esforco; por: string } {
  const risco = riscoDoPedido(pedido)
  if (risco && doJuiz && ESFORCOS.indexOf(doJuiz) > ESFORCOS.indexOf(fase.esforco)) {
    return { esforco: doJuiz, por: `fase ${fase.area}, risco de ${ROTULO_RISCO[risco]}` }
  }
  return { esforco: fase.esforco, por: `fase ${fase.area}` }
}

// ---------- O estado de cada fase, em arquivo ----------

export type EstadoNome = 'rodando' | 'parada' | 'fechada'
export interface EstadoFase extends Fase {
  estado: EstadoNome
  /** ISO 8601. */
  data: string
  /** O identificador do plano: o nome do projeto e a raiz em que ele roda (`idDoPlano`). */
  plano: string
}

export const PASTA_FASES = '.claude/ipm-esforco/fases'

/** Minúsculas, sem acento, só letras, números e hífen. */
export function slugProjeto(projeto: string): string {
  const s = normalizar(projeto).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '')
  return s || 'projeto'
}

/** O id da sessão como nome de arquivo: nada fora de letras, números, `_` e `-`. */
export function nomeSeguro(id: string): string {
  return id.replace(/[^A-Za-z0-9_-]+/g, '').slice(0, 80) || 'sessao'
}

/** FNV-1a de 32 bits em hexadecimal: curto, estável e igual em todas as máquinas. */
function fnv1a(texto: string): string {
  let h = 0x811c9dc5
  for (const c of texto) {
    h ^= c.codePointAt(0)!
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** O identificador do plano: o nome exato do projeto (espaços normalizados) e a raiz em que as sessões rodam. "Loja
 * A/B" e "Loja A B", ou o mesmo nome em duas raízes, são planos diferentes. */
export function idDoPlano(projeto: string, raiz: string, proposta?: string): string {
  return fnv1a(`${chaveProjeto(projeto)}\u0000${raiz}${proposta ? `\u0000${proposta}` : ''}`)
}

/** Um id curto para uma proposta de fases, a partir de algo que muda a cada proposta (sessão, hora, pedido). */
export function novoIdProposta(semente: string): string {
  return fnv1a(semente).slice(0, 6)
}

/** O nome do projeto para comparar: sem diferença de caixa, acento ou espaço; a pontuação conta. */
export function chaveProjeto(projeto: string): string {
  return normalizar(espacos(projeto))
}

/** A pasta do plano: o nome legível e o identificador, para dois planos nunca dividirem a pasta. */
export function pastaDoProjeto(home: string, projeto: string, raiz: string, proposta?: string): string {
  return `${home}/${PASTA_FASES}/${slugProjeto(projeto)}-${idDoPlano(projeto, raiz, proposta)}`
}

export function caminhoDaFase(home: string, projeto: string, raiz: string, sessao: string, proposta?: string): string {
  return `${pastaDoProjeto(home, projeto, raiz, proposta)}/${nomeSeguro(sessao)}.json`
}

export function estadoDaFase(fase: Fase, estado: EstadoNome, agora: number, raiz: string): EstadoFase {
  return { ...fase, estado, data: new Date(agora).toISOString(), plano: idDoPlano(fase.projeto, raiz, fase.proposta) }
}

/** Lê um arquivo de estado do plano esperado. Quebrado, fora do formato, com campo vazio, data inválida ou de outro
 * plano devolve `undefined`: quem lê conta isso como contagem incompleta. */
export function lerEstadoFase(textoArquivo: string | undefined, esperado?: { projeto: string; plano: string }): EstadoFase | undefined {
  if (!textoArquivo) return undefined
  try {
    const j = JSON.parse(textoArquivo) as Record<string, unknown>
    if (!j || typeof j !== 'object' || Array.isArray(j)) return undefined
    const { area, projeto, modelo, esforco, estado, data, plano, proposta } = j
    if (typeof area !== 'string' || typeof projeto !== 'string' || typeof data !== 'string' || typeof plano !== 'string' || !/^[0-9a-f]{8}$/.test(plano)) return undefined
    if (!area.trim() || !projeto.trim() || !Number.isFinite(Date.parse(data))) return undefined
    if (!MODELOS.includes(modelo as Modelo) || !ESFORCOS.includes(esforco as Esforco)) return undefined
    if (estado !== 'rodando' && estado !== 'parada' && estado !== 'fechada') return undefined
    if (esperado && (plano !== esperado.plano || chaveProjeto(projeto) !== chaveProjeto(esperado.projeto))) return undefined
    const lido: EstadoFase = { area, projeto, modelo: modelo as Modelo, esforco: esforco as Esforco, estado, data, plano }
    return typeof proposta === 'string' && /^[a-z0-9]{4,12}$/.test(proposta) ? { ...lido, proposta } : lido
  } catch {
    return undefined
  }
}

/** Os projetos do plano que a orquestradora propôs: as linhas `[fase: …]` das respostas dela, sem repetir. Um exemplo
 * citado pela pessoa não é plano. */
export function projetosCitados(mensagens: readonly Mensagem[]): string[] {
  return unirProjetos([], planosCitados(mensagens).map(p => p.projeto))
}

/** Um plano da orquestradora: o projeto e, quando o cabeçalho trouxe, o id da proposta. */
export interface Plano {
  projeto: string
  proposta?: string
}
const chaveDoPlano = (p: Plano) => `${chaveProjeto(p.projeto)}\u0000${p.proposta ?? ''}`

/** Os planos das linhas `[fase: …]` das respostas, sem repetir: mesmo nome com propostas diferentes são dois. */
export function planosCitados(mensagens: readonly Mensagem[]): Plano[] {
  const planos: Plano[] = []
  for (const m of mensagens) if (m.role === 'assistant') for (const f of linhasDeFase(m.text)) planos.push(f.proposta ? { projeto: f.projeto, proposta: f.proposta } : { projeto: f.projeto })
  return unirPlanos([], planos)
}

/** A união, sem repetir, dos planos guardados com os citados. */
export function unirPlanos(guardados: readonly Plano[], citados: readonly Plano[]): Plano[] {
  const vistos = new Map<string, Plano>()
  for (const p of [...guardados, ...citados]) {
    const plano = p.proposta ? { projeto: espacos(p.projeto), proposta: p.proposta } : { projeto: espacos(p.projeto) }
    if (!vistos.has(chaveDoPlano(plano))) vistos.set(chaveDoPlano(plano), plano)
  }
  return [...vistos.values()]
}

// ---------- O vínculo da sessão, em arquivo ----------

/** O vínculo de cada sessão: a fase dela, ou os projetos que ela orquestra. Sobrevive ao histórico que sai da janela. */
export const PASTA_SESSOES = '.claude/ipm-esforco/sessoes'

export interface VinculoSessao {
  fase?: Fase
  /** Os planos que a sessão orquestra. Versões anteriores gravavam só os nomes (`projetos`): viram planos sem proposta. */
  planos?: Plano[]
  /** A proposta de fases à espera do ok da pessoa: o selo volta quando a sessão é reaberta. */
  pendente?: string
  /** Uma proposta cancelada pode continuar citada no histórico da conversa. */
  canceladas?: string[]
}

const ID_PROPOSTA = /^[a-z0-9]{4,12}$/

export function caminhoDoVinculo(home: string, sessao: string): string {
  return `${home}/${PASTA_SESSOES}/${nomeSeguro(sessao)}.json`
}

/** Lê o vínculo; o que não estiver no formato fica de fora. */
export function lerVinculo(textoArquivo: string | undefined): VinculoSessao | undefined {
  if (!textoArquivo) return undefined
  try {
    const j = JSON.parse(textoArquivo) as Record<string, unknown>
    if (!j || typeof j !== 'object' || Array.isArray(j)) return undefined
    const out: VinculoSessao = {}
    const f = j.fase as Record<string, unknown> | undefined
    if (f && typeof f === 'object' && typeof f.area === 'string' && typeof f.projeto === 'string'
      && MODELOS.includes(f.modelo as Modelo) && ESFORCOS.includes(f.esforco as Esforco) && f.area.trim() && f.projeto.trim()) {
      out.fase = { area: espacos(f.area), projeto: espacos(f.projeto), modelo: f.modelo as Modelo, esforco: f.esforco as Esforco }
      if (typeof f.proposta === 'string' && ID_PROPOSTA.test(f.proposta)) out.fase.proposta = f.proposta
    }
    const planos: Plano[] = []
    const nomeValido = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '' && v.length <= TAMANHO_CAMPO
    if (Array.isArray(j.projetos)) for (const v of j.projetos) if (nomeValido(v)) planos.push({ projeto: v })
    if (Array.isArray(j.planos)) for (const v of j.planos as Record<string, unknown>[]) {
      if (!v || typeof v !== 'object' || !nomeValido(v.projeto)) continue
      planos.push(typeof v.proposta === 'string' && ID_PROPOSTA.test(v.proposta) ? { projeto: v.projeto, proposta: v.proposta } : { projeto: v.projeto })
    }
    if (planos.length || (Array.isArray(j.planos) && j.planos.length === 0)) out.planos = unirPlanos([], planos).slice(-50)
    if (typeof j.pendente === 'string' && ID_PROPOSTA.test(j.pendente)) out.pendente = j.pendente
    if (Array.isArray(j.canceladas)) {
      const ids = j.canceladas.filter((id): id is string => typeof id === 'string' && ID_PROPOSTA.test(id))
      if (ids.length) out.canceladas = [...new Set(ids)]
    }
    return out.fase || out.planos || out.pendente || out.canceladas ? out : undefined
  } catch {
    return undefined
  }
}

/** A união, sem repetir, dos projetos do histórico com os já guardados. */
export function unirProjetos(guardados: readonly string[], citados: readonly string[]): string[] {
  const vistos = new Map<string, string>()
  for (const p of [...guardados, ...citados].map(espacos)) if (!vistos.has(chaveProjeto(p))) vistos.set(chaveProjeto(p), p)
  return [...vistos.values()]
}

export interface ResumoFases {
  total: number
  rodando: number
  fechadas: number
  /** Algum arquivo não pôde ser lido ou validado, ou a pasta não pôde ser listada. */
  incompleta?: boolean
}

export function resumirFases(estados: readonly EstadoFase[], incompleta = false): ResumoFases {
  return {
    total: estados.length,
    rodando: estados.filter(e => e.estado === 'rodando').length,
    fechadas: estados.filter(e => e.estado === 'fechada').length,
    ...(incompleta ? { incompleta } : {}),
  }
}

/** `IPM Effort · 4 fases · 1 rodando · 2 fechadas`, com `· contagem incompleta` quando algo não pôde ser lido; nada
 * quando não há fase nem erro. */
export function linhaOrquestradora(r: ResumoFases): string | undefined {
  if (r.total <= 0) return r.incompleta ? 'IPM Effort · contagem de fases incompleta' : undefined
  const linha = `IPM Effort · ${r.total} ${r.total === 1 ? 'fase' : 'fases'} · ${r.rodando} rodando · ${r.fechadas} ${r.fechadas === 1 ? 'fechada' : 'fechadas'}`
  return r.incompleta ? `${linha} · contagem incompleta` : linha
}

// ---------- Cores do selo ----------

/** Cobre e laranja da identidade do mod. Texto branco só sobre o cobre: sobre o laranja não chega a 4,5:1. */
export const COBRE = '#C2500A'
export const LARANJA = '#E8630C'
export const BRANCO = '#FFFFFF'

/** As cores do selo: branco sobre cobre; na faixa que já é cobre, cobre sobre branco. */
export function coresSelo(sobreCobre: boolean): { fundo: string; texto: string } {
  return sobreCobre ? { fundo: BRANCO, texto: COBRE } : { fundo: COBRE, texto: BRANCO }
}
