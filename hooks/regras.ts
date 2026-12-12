// IPM Effort: o motor de regras locais. Funções puras, sem `$`: o register.tsx lê os arquivos e chama estas.
//
// Ordem de decisão:
//  1. Pedido na conversa principal: a primeira regra de `pedidos` que casa decide esforço (e modelo, que só troca no
//     primeiro pedido da sessão). Nenhuma casa: o juiz Haiku do effortless decide, como antes.
//  2. Subagente: a primeira regra de `papeis` que casa decide modelo e esforço. `fork` herda sempre (a ferramenta ignora).
//  3. Ferramenta: a primeira `guarda` que casa barra ou avisa.
// As regras da pasta (`<raiz>/.claude/regras-esforco.json`) vêm antes das do perfil em uso (hooks/perfis.ts).

export type Esforco = 'low' | 'medium' | 'high' | 'xhigh' | 'max'
export type Modelo = 'haiku' | 'sonnet' | 'opus' | 'fable'
export const ESFORCOS: readonly Esforco[] = ['low', 'medium', 'high', 'xhigh', 'max']
export const MODELOS: readonly Modelo[] = ['haiku', 'sonnet', 'opus', 'fable']

/** Uma regra de pedido. `quando`: expressões regulares, testadas no texto sem acento e em minúsculas. */
export interface RegraPedido {
  id: string
  quando: string[]
  /** `herda`: mantém o esforço e o modelo em uso (resposta curta, "segue", "sim"). */
  esforco: Esforco | 'herda'
  modelo?: Modelo
  /** Até quantos caracteres o pedido pode ter para a regra valer (ex.: confirmações curtas). */
  maxCaracteres?: number
  por: string
}

/** Uma regra de papel de subagente. Casa por `tipos` (subagentType exato) ou por `quando` (descrição + começo do brief). */
export interface RegraPapel {
  id: string
  tipos?: string[]
  quando?: string[]
  modelo: Modelo | 'herda'
  esforco: Esforco | 'herda'
  /** Teto de turnos do subagente (passos de modelo). Ao bater, o mod pede que ele grave o estado e devolva. */
  teto?: number
  /** O que o mod diz ao subagente no teto. Vazio: a mensagem padrão. */
  msgTeto?: string
  /** Não se continua por mensagem (SendMessage): o contexto dele só cresce. Abrir outro. */
  semContinuar?: boolean
  /** O motivo dado quando alguém tenta continuar o papel por mensagem. Vazio: a mensagem padrão. */
  msgSemContinuar?: string
  por: string
}

/**
 * Regra do brief de um subagente: olha o texto inteiro do brief de um papel antes de lançar.
 * `quando` diz em que contexto vale (ex.: brief que cita um tipo de arquivo). Dispara se faltar tudo de `falta`, ou se
 * `repete.padrao` aparecer com `repete.minimo` textos distintos ou mais.
 */
export interface RegraBrief {
  id: string
  /** Ids de papel (de `papeis`) a que a regra vale. */
  papeis: string[]
  quando?: string[]
  falta?: string[]
  repete?: { padrao: string; minimo: number }
  acao: 'barrar' | 'avisar'
  /** Marca que, escrita no brief, libera uma regra `barrar` (ex.: `[sem-anexo]`). */
  liberaCom?: string
  msg: string
}

export interface Guarda {
  id: string
  /** Nome da ferramenta (`Bash`, `Read`, `Write`...). */
  ferramenta: string
  /** Expressão regular testada no comando (Bash) ou no caminho (demais), sem acento e em minúsculas. */
  quando: string
  /** Se casar, a guarda não vale (ex.: apagar dentro de /tmp). */
  exceto?: string
  acao: 'barrar' | 'avisar'
  /** Marca que, escrita no comando, libera uma guarda `barrar` depois de conferir (ex.: `# ok-final`). */
  liberaCom?: string
  /** O último pedido dele, se casar, libera a guarda `barrar` (ex.: "pode publicar"). */
  liberaPedido?: string
  /** ...a não ser que o pedido também case com esta (ex.: "não publica ainda"). */
  naoLiberaPedido?: string
  msg: string
}

export interface Regras {
  versao: 1
  pedidos: RegraPedido[]
  papeis: RegraPapel[]
  guardas: Guarda[]
  /** Regras do brief do subagente. Opcional: tabelas antigas não têm. */
  briefs?: RegraBrief[]
  /** Fable em subagente: `avisar` (padrão: pergunta antes), `barrar` (só por arquivo local) ou `livre`. */
  fableEmAgente: 'barrar' | 'avisar' | 'livre'
  /** Quantas imagens um subagente pode ler antes do aviso (economia de uso). */
  imagensPorAgente?: number
}

export const REGRAS_VAZIAS: Regras = { versao: 1, pedidos: [], papeis: [], guardas: [], briefs: [], fableEmAgente: 'avisar' }

/** Minúsculas e sem acento: "Revisão" e "revisao" casam igual. */
export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Só tira o acento. Na expressão regular não se usa `normalizar`: minúsculas trocariam `\S` por `\s`, `\W` por `\w`. */
function semAcento(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '')
}

const cache = new Map<string, RegExp | null>()
/** Compila uma vez; expressão inválida nunca casa (e é listada por `validar`). Caixa: a flag `i`. */
function re(fonte: string): RegExp | null {
  if (!cache.has(fonte)) {
    try {
      cache.set(fonte, new RegExp(semAcento(fonte), 'i'))
    } catch {
      cache.set(fonte, null)
    }
  }
  return cache.get(fonte) ?? null
}
function casa(fontes: string[] | undefined, texto: string): string | undefined {
  for (const f of fontes ?? []) if (re(f)?.test(texto)) return f
  return undefined
}

type Campos = Record<string, unknown>
const objeto = (v: unknown): v is Campos => v !== null && typeof v === 'object' && !Array.isArray(v)
const preenchido = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const inteiroPositivo = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
const textos = (v: unknown): v is string[] => Array.isArray(v) && v.every(preenchido)
const expressao = (v: unknown) => preenchido(v) && re(v) !== null
const expressoes = (v: unknown) => textos(v) && v.every(expressao)
const esforcoValido = (v: unknown) => v === 'herda' || ESFORCOS.some(e => e === v)
const modeloValido = (v: unknown) => MODELOS.some(m => m === v)
const acaoValida = (v: unknown) => v === 'barrar' || v === 'avisar'
const opcional = (v: unknown, aceita: (x: unknown) => boolean) => v === undefined || aceita(v)

type Verificador = (valor: unknown) => boolean
const opc = (aceita: Verificador): Verificador => v => opcional(v, aceita)
const listaComTexto = (v: unknown) => textos(v) && v.length > 0
const modeloOuHerda = (v: unknown) => v === 'herda' || modeloValido(v)

const campos = {
  pedidos: { quando: (v: unknown) => listaComTexto(v) && expressoes(v), esforco: esforcoValido, por: preenchido,
    modelo: opc(modeloValido), maxCaracteres: opc(inteiroPositivo) },
  papeis: { tipos: opc(textos), quando: opc(expressoes), modelo: modeloOuHerda, esforco: esforcoValido, por: preenchido,
    teto: opc(inteiroPositivo), msgTeto: opc(preenchido), semContinuar: opc(v => typeof v === 'boolean'), msgSemContinuar: opc(preenchido) },
  guardas: { ferramenta: preenchido, quando: expressao, acao: acaoValida, msg: preenchido, exceto: opc(expressao),
    liberaCom: opc(preenchido), liberaPedido: opc(expressao), naoLiberaPedido: opc(expressao) },
  briefs: { papeis: listaComTexto, acao: acaoValida, msg: preenchido, quando: opc(expressoes), falta: opc(expressoes),
    liberaCom: opc(preenchido), repete: opc(v => objeto(v) && expressao(v.padrao) && inteiroPositivo(v.minimo)) },
}

function motivoDescarte(colecao: keyof typeof campos, c: unknown): string | undefined {
  if (!objeto(c)) return 'esperado um objeto'
  if (!preenchido(c.id)) return 'id ausente ou inválido'
  for (const [campo, aceita] of Object.entries(campos[colecao])) {
    if (aceita(c[campo])) continue
    const valor = c[campo]
    if (['quando', 'exceto', 'liberaPedido', 'naoLiberaPedido', 'falta'].includes(campo)) {
      const fontes = Array.isArray(valor) ? valor : [valor]
      const invalida = fontes.find(f => preenchido(f) && !re(f))
      if (invalida) return `campo ${campo}: expressão inválida ${JSON.stringify(invalida)}`
    }
    return `campo ${campo} ausente ou inválido`
  }
  if (colecao === 'papeis' && !listaComTexto(c.tipos) && !listaComTexto(c.quando)) return 'faltam tipos ou quando'
  if (colecao === 'briefs' && !listaComTexto(c.falta) && !c.repete) return 'faltam falta ou repete'
}

function lista<T>(colecao: keyof typeof campos, j: Campos, descartes: string[]): T[] {
  const valor = j[colecao]
  if (!Array.isArray(valor)) {
    if (valor !== undefined) descartes.push(`${colecao}: esperada uma lista`)
    return []
  }
  return valor.filter((item, i) => {
    const motivo = motivoDescarte(colecao, item)
    if (motivo) {
      const id = objeto(item) && preenchido(item.id) ? ` (${item.id})` : ''
      descartes.push(`${colecao}[${i}]${id}: ${motivo}`)
    }
    return !motivo
  })
}

/** Conserva os itens válidos e informa o que foi descartado durante a leitura. */
export function lerRegras(texto: string | undefined, descartes: string[] = []): Partial<Regras> {
  if (!texto?.trim()) return {}
  try {
    const j: unknown = JSON.parse(texto)
    if (!objeto(j)) {
      descartes.push('esperado um objeto de regras')
      return {}
    }
    const out: Partial<Regras> = {
      pedidos: lista('pedidos', j, descartes),
      papeis: lista('papeis', j, descartes),
      guardas: lista('guardas', j, descartes),
      briefs: lista('briefs', j, descartes),
    }
    if (j.fableEmAgente === 'barrar' || j.fableEmAgente === 'avisar' || j.fableEmAgente === 'livre') out.fableEmAgente = j.fableEmAgente
    if (inteiroPositivo(j.imagensPorAgente)) out.imagensPorAgente = j.imagensPorAgente
    return out
  } catch {
    descartes.push('JSON inválido')
    return {}
  }
}

/** As da pasta antes das do mod; um id repetido fica só com a da pasta. Escalares: a pasta manda. */
export function mesclar(doMod: Partial<Regras>, daPasta: Partial<Regras>): Regras {
  const junta = <T extends { id: string }>(a: T[] = [], b: T[] = []): T[] => {
    const ids = new Set(a.map(x => x.id))
    return [...a, ...b.filter(x => !ids.has(x.id))]
  }
  return {
    versao: 1,
    pedidos: junta(daPasta.pedidos, doMod.pedidos),
    papeis: junta(daPasta.papeis, doMod.papeis),
    guardas: junta(daPasta.guardas, doMod.guardas),
    briefs: junta(daPasta.briefs, doMod.briefs),
    fableEmAgente: daPasta.fableEmAgente ?? doMod.fableEmAgente ?? REGRAS_VAZIAS.fableEmAgente,
    imagensPorAgente: doMod.imagensPorAgente,
  }
}

/** Problemas de um conjunto de regras, em português, para o `/esforco regras`. Vazio = tudo certo. */
export function validar(r: Regras): string[] {
  const erros: string[] = []
  const esf = (v: unknown, id: string) => {
    if (v !== 'herda' && !ESFORCOS.includes(v as Esforco)) erros.push(`${id}: esforço "${String(v)}" não existe`)
  }
  const mod = (v: unknown, id: string, herda: boolean) => {
    if (v === undefined || (herda && v === 'herda')) return
    if (!MODELOS.includes(v as Modelo)) erros.push(`${id}: modelo "${String(v)}" não existe`)
  }
  const exp = (fontes: string[] | undefined, id: string) => {
    for (const f of fontes ?? []) if (re(f) === null) erros.push(`${id}: expressão inválida ${JSON.stringify(f)}`)
  }
  for (const p of r.pedidos) {
    esf(p.esforco, `pedido ${p.id}`)
    mod(p.modelo, `pedido ${p.id}`, false)
    exp(p.quando, `pedido ${p.id}`)
  }
  for (const p of r.papeis) {
    esf(p.esforco, `papel ${p.id}`)
    mod(p.modelo, `papel ${p.id}`, true)
    exp(p.quando, `papel ${p.id}`)
    if (!p.tipos?.length && !p.quando?.length) erros.push(`papel ${p.id}: sem tipos nem quando, nunca casa`)
  }
  for (const g of r.guardas) {
    exp([g.quando], `guarda ${g.id}`)
    if (g.exceto) exp([g.exceto], `guarda ${g.id}`)
    if (g.liberaPedido) exp([g.liberaPedido], `guarda ${g.id}`)
    if (g.naoLiberaPedido) exp([g.naoLiberaPedido], `guarda ${g.id}`)
    if (g.acao !== 'barrar' && g.acao !== 'avisar') erros.push(`guarda ${g.id}: ação "${String(g.acao)}" não existe`)
  }
  const idsPapel = new Set(r.papeis.map(p => p.id))
  for (const b of r.briefs ?? []) {
    exp(b.quando, `brief ${b.id}`)
    exp(b.falta, `brief ${b.id}`)
    if (b.repete) exp([b.repete.padrao], `brief ${b.id}`)
    if (!b.falta?.length && !b.repete) erros.push(`brief ${b.id}: sem falta nem repete, nunca dispara`)
    for (const p of b.papeis ?? []) if (!idsPapel.has(p)) erros.push(`brief ${b.id}: papel "${p}" não existe`)
    if (b.acao !== 'barrar' && b.acao !== 'avisar') erros.push(`brief ${b.id}: ação "${String(b.acao)}" não existe`)
  }
  return erros
}

export interface DecisaoPedido {
  regra: string
  esforco: Esforco | 'herda'
  modelo?: Modelo
  por: string
}

/** A primeira regra de pedido que casa, ou undefined (aí o juiz Haiku decide). */
export function decidirPedido(r: Regras, texto: string, permitirHeranca = true): DecisaoPedido | undefined {
  const t = normalizar(texto.trim())
  if (!t) return undefined
  for (const p of r.pedidos) {
    if (!permitirHeranca && p.esforco === 'herda') continue
    if (p.maxCaracteres !== undefined && t.length > p.maxCaracteres) continue
    // Para herdar, a expressão precisa reconhecer a mensagem inteira.
    const corresponde = p.esforco === 'herda'
      ? p.quando.some(f => re(`^(?:${f})$`)?.test(t))
      : casa(p.quando, t) !== undefined
    if (corresponde) return { regra: p.id, esforco: p.esforco, modelo: p.modelo, por: p.por }
  }
  return undefined
}

export interface DecisaoPapel {
  regra: string
  modelo: Modelo | 'herda'
  esforco: Esforco | 'herda'
  teto?: number
  msgTeto?: string
  semContinuar?: boolean
  msgSemContinuar?: string
  por: string
}

/**
 * A regra do subagente: `fork` herda sempre; senão a primeira da lista que casa, pelo tipo exato ou (regra sem `tipos`)
 * pela descrição e o começo do brief. Uma passada só, na ordem da lista: a regra mais geral de um tipo fica no fim, para
 * um subagente com descrição mais específica cair antes na regra dele.
 */
export function decidirPapel(r: Regras, tipo: string, descricao: string, brief: string): DecisaoPapel | undefined {
  if (tipo === 'fork') return { regra: 'fork', modelo: 'herda', esforco: 'herda', por: 'fork herda modelo e esforço' }
  const t = normalizar(`${descricao}\n${brief.slice(0, 600)}`)
  const achou = r.papeis.find(p => (p.tipos?.length ? p.tipos.includes(tipo) : casa(p.quando, t) !== undefined))
  return (
    achou && {
      regra: achou.id,
      modelo: achou.modelo,
      esforco: achou.esforco,
      teto: achou.teto,
      ...(achou.msgTeto ? { msgTeto: achou.msgTeto } : {}),
      ...(achou.semContinuar ? { semContinuar: true } : {}),
      ...(achou.msgSemContinuar ? { msgSemContinuar: achou.msgSemContinuar } : {}),
      por: achou.por,
    }
  )
}

/**
 * A primeira regra de brief que dispara para o papel, ou undefined. Olha a descrição e o brief inteiro, sem acento e em
 * minúsculas. Uma `barrar` com a marca `liberaCom` no brief passa.
 */
export function checarBrief(r: Regras, papel: string, descricao: string, brief: string): Disparo | undefined {
  const t = normalizar(`${descricao}\n${brief}`)
  for (const b of r.briefs ?? []) {
    if (!b.papeis?.includes(papel)) continue
    if (b.quando?.length && casa(b.quando, t) === undefined) continue
    let dispara = false
    if (b.falta?.length && casa(b.falta, t) === undefined) dispara = true
    if (!dispara && b.repete) {
      const rx = re(b.repete.padrao)
      if (rx) {
        const todos = new RegExp(rx.source, 'gi')
        const distintos = new Set([...t.matchAll(todos)].map(m => m[0]))
        if (distintos.size >= b.repete.minimo) dispara = true
      }
    }
    if (!dispara) continue
    if (b.acao === 'barrar' && b.liberaCom && t.includes(normalizar(b.liberaCom))) continue
    return { guarda: b.id, acao: b.acao, msg: b.msg }
  }
  return undefined
}

/** O que a guarda olha em cada ferramenta: o comando no Bash, o caminho nas de arquivo. */
export function alvoDaFerramenta(ferramenta: string, entrada: unknown): string {
  const e = (entrada ?? {}) as Record<string, unknown>
  if (ferramenta === 'Bash') return String(e.command ?? '')
  for (const k of ['file_path', 'path', 'notebook_path', 'url', 'pattern']) if (typeof e[k] === 'string') return e[k] as string
  return ''
}

export interface Disparo {
  guarda: string
  acao: 'barrar' | 'avisar'
  msg: string
}

/**
 * A primeira guarda que casa com a chamada, ou undefined. Uma `barrar` passa com a marca `liberaCom` no comando, ou
 * quando o último pedido dele casa com `liberaPedido` (e não com `naoLiberaPedido`).
 */
export function checarGuardas(r: Regras, ferramenta: string, entrada: unknown, ultimoPedido = ''): Disparo | undefined {
  const bruto = alvoDaFerramenta(ferramenta, entrada)
  if (!bruto) return undefined
  const alvo = normalizar(bruto)
  const pedido = normalizar(ultimoPedido)
  for (const g of r.guardas) {
    if (g.ferramenta !== ferramenta) continue
    if (!re(g.quando)?.test(alvo)) continue
    if (g.exceto && re(g.exceto)?.test(alvo)) continue
    if (g.acao === 'barrar' && g.liberaCom && alvo.includes(normalizar(g.liberaCom))) continue
    if (
      g.acao === 'barrar' &&
      g.liberaPedido &&
      pedido &&
      re(g.liberaPedido)?.test(pedido) &&
      !(g.naoLiberaPedido && re(g.naoLiberaPedido)?.test(pedido))
    )
      continue
    return { guarda: g.id, acao: g.acao, msg: g.msg }
  }
  return undefined
}

/**
 * O último pedido autoriza o Fable de forma afirmativa ("pode usar o Fable", "libero o Fable", "Fable ok"). Citar o
 * modelo não basta, e uma negação perto dele ("não use o Fable", "sem Fable") nunca autoriza.
 */
export function consentiuFable(ultimoPedido: string): boolean {
  const t = normalizar(ultimoPedido).trim().replace(/[.!]+$/, '')
  // A frase inteira precisa expressar consentimento presente. Uma oração livre depois do
  // modelo pode adiar o ok; nesses casos o guardião apresenta o diálogo.
  const direto = /^(?:(?:sim|ok|por favor)[, ]+)?(?:(?:podem? usar|usem?|usa|libero|autorizo) (?:o )?fable|(?:o )?fable (?:liberado|autorizado|ok))\b/
  const autorizacao = direto.exec(t)
  if (!autorizacao) return false
  const escopo = t.slice(autorizacao[0].length).trim()
  return !escopo || /^(?:agora|nisso|(?:ness[ae]|nest[ae]|(?:para|pra) (?:a|o|esta|este|essa|esse)) (?:tarefa|revisao|analise|fase|etapa|pedido|projeto|trabalho))$/.test(escopo)
}

/**
 * O modelo que a definição de um agente fixa, lido do arquivo `.md` (linha `model:` do cabeçalho). `null` quando não há
 * definição (texto vazio); `inherit` quando ela existe e não fixa modelo, ou pede para herdar.
 */
export function modeloDaDefinicao(texto: string): string | null {
  const t = texto.replace(/\r\n?/g, '\n')
  if (!t.trim()) return null
  const cab = /^---[ \t]*\n([\s\S]*?)\n---(?:\s|$)/.exec(t.trimStart())
  if (!cab) return t.trimStart().startsWith('---') ? 'desconhecido' : 'inherit'
  const linha = /^[ \t]*["']?model["']?[ \t]*:(.*)$/m.exec(cab[1] ?? '')
  if (!linha) return 'inherit'
  return /^\s*["']?([\w.\-[\]]+)["']?\s*(?:#.*)?$/.exec(linha[1] ?? '')?.[1] ?? 'desconhecido'
}

/**
 * Fable num subagente, pelo modelo efetivo (o pedido explícito, o do papel ou o do chat): `segue` sem Fable, com
 * `livre` ou com o ok afirmativo no último pedido; `perguntar` no `avisar` (o guardião avisa e pede o ok); `barrar`
 * só quando a regra local pede.
 */
export function fableDecisao(r: Regras, modelo: string | undefined, ultimoPedido: string): 'segue' | 'perguntar' | 'barrar' {
  if (r.fableEmAgente === 'livre') return 'segue'
  if (modelo && /^(?:claude-)?(?:sonnet|opus|haiku)(?:[-.]\d+)*(?:\[1m\])?$/i.test(modelo)) return 'segue'
  if (consentiuFable(ultimoPedido)) return 'segue'
  return r.fableEmAgente === 'barrar' ? 'barrar' : 'perguntar'
}

/** Compatibilidade: `true` quando a regra local barra o Fable sem o ok afirmativo. */
export function fableBarrado(r: Regras, modelo: string | undefined, ultimoPedido: string): boolean {
  return !!modelo && fableDecisao(r, modelo, ultimoPedido) === 'barrar'
}

/** Alias que o engine aceita em `model` (turn.step e agent.spawn). */
export function aliasDoModelo(m: Modelo): string {
  return m
}

/** Ordem de custo, para nunca subir o modelo de um subagente acima do da conversa sem regra explícita. */
export function rankModelo(id: string): number {
  const k = MODELOS.find(m => id.toLowerCase().includes(m))
  return k ? MODELOS.indexOf(k) : -1
}

/** Imagem: o que conta no teto de quadros por agente. */
export function ehImagem(caminho: string): boolean {
  return /\.(png|jpe?g|webp|gif|heic|tiff?)$/i.test(caminho)
}
