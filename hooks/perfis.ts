// IPM Effort: perfis de trabalho. Funções puras, sem `$`: o register.tsx lê o arquivo local e
// chama estas.
//
// Um perfil é um conjunto de regras no formato de `regras.ts` (`Regras`). Três vêm no mod (Roteiro, Ideias, Geral).
// O de Vídeo NÃO vem no código: é um arquivo local (`~/.claude/ipm-esforco/perfil-video.json`), e o perfil só
// aparece quando esse arquivo existe. A regra da pasta (`<raiz>/.claude/regras-esforco.json`) continua antes do perfil.
//
// As regras dos perfis só valem quando o pedido casa claramente (nenhuma é "pega-tudo"): fora isso, o juiz Haiku
// decide o esforço, como no effortless.
//
// Auto decide por pedido, pelas palavras, pela pasta e por fim pelo perfil Geral.
import { lerRegras, normalizar, REGRAS_VAZIAS, type Regras } from './regras'
import { lerOrquestracaoLocal, type OrquestracaoLocal } from './orquestracao'

export type Perfil = 'video' | 'roteiro' | 'ideias' | 'geral'
export type PerfilEscolha = 'auto' | Perfil
export const PERFIS: readonly Perfil[] = ['video', 'roteiro', 'ideias', 'geral']
export const ESCOLHAS_PERFIL: readonly PerfilEscolha[] = ['auto', 'video', 'roteiro', 'ideias', 'geral']

/** O nome curto, para a barra, o guia e o painel. */
export const ROTULO_PERFIL: Record<PerfilEscolha, string> = {
  auto: 'Auto',
  video: 'Vídeo',
  roteiro: 'Roteiro',
  ideias: 'Ideias',
  geral: 'Geral',
}

/** O que cada perfil faz, numa linha. */
export const SOBRE_PERFIL: Record<PerfilEscolha, string> = {
  auto: 'Adivinha pelo pedido e pela pasta; você troca quando quiser.',
  video: 'Edição de vídeo, com as regras do seu arquivo local.',
  roteiro: 'Roteiro de vídeo curto, carrossel e legenda longa: Sonnet 5.5 em Medium, revisão final em High.',
  ideias: 'Ganchos, pautas, títulos, legendas curtas e calendário: Sonnet 5.5 em Low, Haiku 5.5 no mecânico.',
  geral: 'Sem regras da casa: o juiz decide sozinho.',
}

/** A configuração salva como texto; qualquer outra coisa vira Auto. */
export function lerEscolhaPerfil(valor: unknown, temVideo = true): PerfilEscolha {
  const v = typeof valor === 'string' ? valor.trim() : ''
  return (temVideo || v !== 'video') && (ESCOLHAS_PERFIL as readonly string[]).includes(v) ? (v as PerfilEscolha) : 'auto'
}

/** As escolhas que a interface mostra: Vídeo só quando o arquivo local existe. */
export function escolhasDisponiveis(temVideo: boolean): PerfilEscolha[] {
  return ESCOLHAS_PERFIL.filter(p => p !== 'video' || temVideo)
}

// ---------- As regras dos perfis do mod ----------

/** Confirmação curta ("ok", "segue"): mantém o nível em uso. Vale em Roteiro e Ideias. */
export const CONFIRMACAO_CURTA = /^(?:ok(?:[, ]+\s*(?:go|segue))?|sim|s|segue|bora|pode|isso|certo|beleza|blz|valeu|obrigad[oa]|perfeito|aprovado|aprovo|continua|continue|fechou|top|show|go|yes)[.!…]*$/i
const CONFIRMACAO = {
  id: 'confirmacao-curta',
  quando: [CONFIRMACAO_CURTA.source],
  esforco: 'herda' as const,
  por: 'confirmação curta: mantém o nível em uso',
}

const CONTEXTO_CODIGO = /\b(git|github|commit\w*|codigo|python|javascript|typescript|react|repositorio|programacao|software|husky|api|pre[- ](?:push|commit|receive)|post[- ](?:commit|merge|receive)|useeffect|usestate|vue|nodejs|node\.js|webhooks?|bash|shell)\b/i
const SCRIPT_EDITORIAL = /\bscripts?\b[^.?!\n]{0,40}\b(roteiros?|videos?|reels?|youtube)\b|\b(roteiros?|videos?|reels?|youtube)\b[^.?!\n]{0,40}\bscripts?\b/i
// Um hook precisa de destino editorial. O assunto depois da entrega pode ser técnico.
const DESTINO_EDITORIAL = /(?:para|pra|pro|de|do|da) (?:um |uma |o |a |esse |essa |este |esta )?(?:reels?|videos?|posts?|roteiros?|carrossel|semana)\b/
const GANCHO_EDITORIAL = new RegExp(`\\b(?:ganchos?|hooks?)\\s+${DESTINO_EDITORIAL.source}`)
const GANCHO = /\bganchos?\b/
const VERBO_GERAR = /\b(me (da|de|manda)|gera|gere|cri[ae]\w*|sugir[ae]\w*|sugere|pensa|pense|faz|faca)\b/
const PRIMEIRA_CRIACAO = `^(?:(?!${VERBO_GERAR.source})[\\s\\S])*${VERBO_GERAR.source}\\s+`
// O objeto do verbo de criar decide a entrega: pulam-se artigos, quantidades e "uma lista de", e conta o primeiro
// substantivo. "Crie um bot que extraia títulos" entrega um bot; "crie títulos sobre API" entrega títulos. O assunto
// depois do objeto não muda a entrega, e um objeto que não é nem técnico nem editorial fica com o juiz.
const NUMERAL = /(?:dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|catorze|quatorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|(?:duzent|trezent|quatrocent|quinhent|seiscent|setecent|oitocent|novecent)[oa]s|mil)/
const ANTES_DO_OBJETO = `(?:(?:me|pra mim|para mim|um|uma|uns|umas|o|a|os|as|alguns|algumas|novo|nova|novos|novas|mais|outro|outra|outros|outras|\\d+|${NUMERAL.source}(?: e (?:um|uma|${NUMERAL.source}))*|em|lista de|pequeno|pequena|simples)\\s+)*`
const ENTREGA_TECNICA = /\b(funcao|funcoes|script|scripts|classe|classes|metodo|componente|endpoint|regex|expressao regular|query|consulta|parser|scraper|crawler|programa|codigo|modulo|biblioteca|algoritmo|testes? unitarios?|api|cli|extensao|plugin|bots?|apps?|aplicativo|site|sistema|automacao|ferramenta|webhooks?)\b/
const OBJETO = PRIMEIRA_CRIACAO + ANTES_DO_OBJETO
const GERAR_EDITORIAL = new RegExp(`${OBJETO}(pautas?|titulos?|legendas?|ideias?|calendario)\\b`)
const GERAR_GANCHO_EDITORIAL = new RegExp(OBJETO + GANCHO_EDITORIAL.source)

/** A oração relativa e o assunto descrevem a entrega. Só o objeto principal escolhe o perfil. */
function entregaPrincipal(texto: string): string {
  const verbo = VERBO_GERAR.exec(texto)
  if (!verbo) return texto
  const inicio = verbo.index + verbo[0].length
  return texto.slice(0, inicio) + (texto.slice(inicio).split(/\s+(?:que|sobre)\s+/, 1)[0] ?? '')
}

const GERAR_TECNICO = new RegExp(OBJETO + ENTREGA_TECNICA.source)
export function entregaTecnica(texto: string): boolean {
  const t = normalizar(texto)
  return GERAR_TECNICO.test(t) && !(SCRIPT_EDITORIAL.test(t) && !CONTEXTO_CODIGO.test(t))
}
const CORTE_VIDEO = /\bcortes?\b[^.?!\n]{0,40}\b(videos?|clipes?|takes?)\b|\b(videos?|clipes?|takes?)\b[^.?!\n]{0,40}\bcortes?\b/i

export const REGRAS_ROTEIRO: Regras = {
  ...REGRAS_VAZIAS,
  pedidos: [
    CONFIRMACAO,
    {
      id: 'roteiro-revisao-final',
      quando: ['\\b(revis(a|ao|e|ar)|confer(e|ir|ir)|checa|checar)\\b[^.?!\\n]{0,40}\\b(final|antes de (publicar|postar|gravar|mandar))\\b', '\\brevisao final\\b'],
      esforco: 'high',
      modelo: 'sonnet',
      por: 'revisão final de roteiro: erro custa publicação',
    },
    {
      id: 'roteiro-brainstorm',
      quando: ['\\b(brainstorm|chuva de ideias|me (da|de) (umas?|algumas|\\d+) (ideias|opcoes|versoes)|varias opcoes|rapidinho)\\b'],
      esforco: 'low',
      modelo: 'sonnet',
      por: 'brainstorm rápido: ir e voltar',
    },
    {
      id: 'roteiro-escrever',
      quando: ['\\b(escrev\\w*|cri[ae]\\w*|faz|faca|adapt\\w*|reescrev\\w*|revis[ae]\\w*|melhor[ae]\\w*)\\b[^.?!\\n]{0,40}\\b(roteiros?|carross(el|eis)|legendas? longas?)\\b', `^(?!.*(?:${CONTEXTO_CODIGO.source}))(?=.*(?:${SCRIPT_EDITORIAL.source})).*\\b(escrev\\w*|cri[ae]\\w*|faz|faca|adapt\\w*|reescrev\\w*)\\b`],
      esforco: 'medium',
      modelo: 'sonnet',
      por: 'roteiro: escrever, revisar e adaptar em Medium',
    },
  ],
}

export const REGRAS_IDEIAS: Regras = {
  ...REGRAS_VAZIAS,
  pedidos: [
    CONFIRMACAO,
    {
      id: 'ideias-mecanico',
      quando: ['^(lista|liste|listar|conta|conte|contar|formata|formate|formatar|organiza em tabela|poe em tabela|ordena|ordene)\\b'],
      esforco: 'low',
      modelo: 'haiku',
      por: 'tarefa mecânica: listar, contar, formatar',
    },
    {
      id: 'ideias-gerar',
      quando: [
        GERAR_GANCHO_EDITORIAL.source,
        `^(?!.*(?:${CONTEXTO_CODIGO.source}))${OBJETO}${GANCHO.source}`,
        GERAR_EDITORIAL.source,
      ],
      esforco: 'low',
      modelo: 'sonnet',
      por: 'ideias de conteúdo: ir e voltar em Low',
    },
  ],
}

/** Geral: sem regras da casa. */
export const REGRAS_GERAL: Regras = { ...REGRAS_VAZIAS }

// ---------- O perfil local de vídeo ----------

/** O arquivo local do perfil de vídeo, relativo à pasta do usuário. Fica fora do repositório. */
export const ARQUIVO_VIDEO = '.claude/ipm-esforco/perfil-video.json'

export interface PerfilLocal {
  mensagemImagens?: string
  regras: Partial<Regras>
  /** Pastas que puxam o perfil de vídeo no Auto (começo do caminho da raiz da sessão). `~` vale a pasta do usuário. */
  pastas: string[]
  /** A tabela própria de papéis e as orientações da orquestração por fases (campo opcional `orquestracao`). */
  orquestracao?: OrquestracaoLocal
}

/** Lê o arquivo local de vídeo; ausente ou quebrado devolve `undefined` (o perfil não aparece). */
export function lerPerfilLocal(texto: string | undefined, descartes: string[] = []): PerfilLocal | undefined {
  if (!texto || !texto.trim()) return undefined
  const regras = lerRegras(texto, descartes)
  try {
    const j = JSON.parse(texto) as Record<string, unknown>
    if (!j || typeof j !== 'object' || Array.isArray(j)) return undefined
    const pastas = Array.isArray(j.pastas) ? j.pastas.filter((p): p is string => typeof p === 'string' && p.trim() !== '') : []
    const colecoes = ['pedidos', 'papeis', 'guardas', 'briefs'] as const
    const temRegra = colecoes.some(k => regras[k]?.length)
    const orquestracao = lerOrquestracaoLocal(j.orquestracao)
    if (!temRegra && !pastas.length && !regras.imagensPorAgente && !regras.fableEmAgente && !orquestracao) return undefined
    const mensagemImagens = typeof j.mensagemImagens === 'string' ? j.mensagemImagens.trim() : undefined
    return { regras, pastas, mensagemImagens, ...(orquestracao ? { orquestracao } : {}) }
  } catch {
    return undefined
  }
}

// ---------- Detecção automática ----------

/**
 * As palavras de cada perfil, em expressões regulares testadas no pedido sem acento e em minúsculas. Tabela pura:
 * ganha o perfil com mais expressões casadas; empate segue a ordem da tabela (Roteiro, Ideias, Vídeo).
 */
export const PALAVRAS_PERFIL: readonly { perfil: Perfil; quando: RegExp[] }[] = [
  { perfil: 'roteiro', quando: [/\broteiros?\b/, SCRIPT_EDITORIAL, /\bcarross(el|eis)\b/, /\blegendas? longas?\b/] },
  { perfil: 'ideias', quando: [
    GANCHO_EDITORIAL, /\bpautas?\b/, /\bideias? de (conteudo|posts?|videos?|reels?)\b/,
    /\blegendas?\b/, /\btitulos?\b/, /\bcalendario editorial\b/,
  ] },
  { perfil: 'video', quando: [
    /\b(editar?|edite|editando|editou|edicao)\b[^.?!\n]{0,30}\bvideos?\b/,
    CORTE_VIDEO, /\brender(iza|izar|izacao)?\b/, /\bmotions?\b/,
  ] },
]

/** O perfil que as palavras do pedido apontam, ou `undefined` se nenhuma casa. Vídeo só com o arquivo local. */
export function perfilPelasPalavras(pedido: string, temVideo: boolean): Perfil | undefined {
  const texto = entregaPrincipal(normalizar(pedido))
  if (GERAR_GANCHO_EDITORIAL.test(texto)) return 'ideias'
  const tecnico = entregaTecnica(texto)
  let melhor: Perfil | undefined
  let pontos = 0
  for (const linha of PALAVRAS_PERFIL) {
    if (linha.perfil === 'video' && !temVideo) continue
    if (tecnico && linha.perfil !== 'video') continue
    const n = linha.quando.filter(padrao => {
      if (padrao === GANCHO_EDITORIAL) return padrao.test(texto) || (GANCHO.test(texto) && !CONTEXTO_CODIGO.test(texto))
      return padrao.test(texto) && (padrao !== SCRIPT_EDITORIAL || !CONTEXTO_CODIGO.test(texto))
    }).length
    if (n > pontos) {
      melhor = linha.perfil
      pontos = n
    }
  }
  return melhor
}

/** Se a raiz da sessão fica dentro de uma das pastas (começo do caminho, sem acento nem caixa). */
export function pastaCasa(raiz: string, pastas: string[], home = ''): boolean {
  if (!raiz) return false
  const limpa = (c: string) => normalizar(c.replace(/^~(?=\/|$)/, home).normalize('NFC')).replace(/\/+$/, '')
  const r = limpa(raiz)
  return pastas.some(p => {
    const base = limpa(p)
    return base !== '' && (r === base || r.startsWith(`${base}/`))
  })
}

export interface PerfilDecidido {
  perfil: Perfil
  /** Adivinhado pelo Auto (a barra mostra "auto"). */
  auto: boolean
  /** Por onde o Auto decidiu: palavras, pasta, padrão ou manual. */
  por: 'palavras' | 'pasta' | 'padrao' | 'manual'
}

/** Sem o arquivo local, a escolha manual de Vídeo volta ao Auto. */
export function decidirPerfil(entrada: {
  escolha: PerfilEscolha
  pedido: string
  raiz: string
  home?: string
  local?: PerfilLocal
}): PerfilDecidido {
  const temVideo = entrada.local !== undefined
  if (entrada.escolha !== 'auto' && (entrada.escolha !== 'video' || temVideo)) return { perfil: entrada.escolha, auto: false, por: 'manual' }
  const pelasPalavras = perfilPelasPalavras(entrada.pedido, temVideo)
  if (pelasPalavras) return { perfil: pelasPalavras, auto: true, por: 'palavras' }
  if (temVideo && pastaCasa(entrada.raiz, entrada.local?.pastas ?? [], entrada.home)) return { perfil: 'video', auto: true, por: 'pasta' }
  return { perfil: 'geral', auto: true, por: 'padrao' }
}

/** As regras do perfil (antes da regra da pasta, que o register mescla por cima). */
export function regrasDoPerfil(perfil: Perfil, local?: PerfilLocal): Partial<Regras> {
  if (perfil === 'roteiro') return REGRAS_ROTEIRO
  if (perfil === 'ideias') return REGRAS_IDEIAS
  if (perfil === 'video') return local?.regras ?? REGRAS_GERAL
  return REGRAS_GERAL
}

/** O texto da barra: "Roteiro", ou "Roteiro auto" quando foi adivinhado. */
export function rotuloBarra(d: PerfilDecidido): string {
  return d.auto ? `${ROTULO_PERFIL[d.perfil]} auto` : ROTULO_PERFIL[d.perfil]
}
