import dados from './modelos-dados'

// Regras do guia de escolha de modelos (data/effortless-modelos.json): detecta o tipo de tarefa pelo pedido e diz
// qual modelo cada classe (custo-benefício, mediano, melhor) indica. Só informa: nada aqui troca modelo nem esforço.

export type Classe = 'custoBeneficio' | 'mediano' | 'melhor'
export const CLASSES: Classe[] = ['custoBeneficio', 'mediano', 'melhor']
const ROTULO: Record<Classe, string> = { custoBeneficio: 'custo-benefício', mediano: 'mediano', melhor: 'melhor' }

type Modelo = { id: string; nome: string; familia: string; esforco: string; custo: number; indice: number }
type Escolha = { modelo: string; nota?: string } | null
type Tarefa = { id: string; nome: string; palavras: string[]; classes: Record<Classe, Escolha>; observacao?: string }
type Armadilha = { modelos: string[]; tarefas: string[]; motivo: string }

const MODELOS = dados.modelos as unknown as Modelo[]
const TAREFAS = dados.tarefas as unknown as Tarefa[]
const ARMADILHAS = dados.armadilhas as unknown as Armadilha[]
const FATOS = dados.avisoFatos as { modelos: string[]; tarefas: string[]; motivo: string }

const modeloDe = (id: string) => MODELOS.find(m => m.id === id)

/** Minúsculas e sem acento: "Animação" casa com "animacao". */
function limpo(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

function aparece(texto: string, palavra: string): boolean {
  const p = limpo(palavra).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(^|[^a-z0-9])${p}([^a-z0-9]|$)`).test(texto)
}

/** A tarefa com mais palavras-chave no pedido (empate: a primeira da lista); sem nenhuma, a geral. */
export function detectarTarefa(pedido: string): Tarefa {
  const texto = limpo(pedido)
  let melhor: Tarefa | undefined
  let pontos = 0
  for (const t of TAREFAS) {
    const n = t.palavras.filter(p => aparece(texto, p)).length
    if (n > pontos) {
      melhor = t
      pontos = n
    }
  }
  return melhor ?? (TAREFAS.find(t => t.id === 'geral') as Tarefa)
}

/** Classes que existem nesta tarefa, da mais barata para a melhor; o modelo de uma classe repetida entra uma vez. */
export function classesDe(tarefa: Tarefa): { classe: Classe; modelo: Modelo; nota?: string }[] {
  const saida: { classe: Classe; modelo: Modelo; nota?: string }[] = []
  for (const classe of CLASSES) {
    const escolha = tarefa.classes[classe]
    const modelo = escolha ? modeloDe(escolha.modelo) : undefined
    if (!escolha || !modelo) continue
    if (saida.some(s => s.modelo.id === modelo.id)) continue
    saida.push({ classe, modelo, nota: escolha.nota })
  }
  return saida
}

/** Começa pelo custo-benefício (ou pelo melhor, se a tarefa não tem); com orçamento em US$, a classe mais alta que caiba. */
export function escolher(tarefa: Tarefa, orcamento?: number): { classe: Classe; modelo: Modelo } | undefined {
  const lista = classesDe(tarefa)
  if (!lista.length) return undefined
  if (orcamento === undefined) return lista[0]
  const cabem = lista.filter(s => s.modelo.custo <= orcamento)
  return cabem.length ? cabem[cabem.length - 1] : undefined
}

/** Armadilha que atinge este modelo nesta tarefa (tarefas vazias = vale para todas). */
export function armadilhaDe(modeloId: string, tarefaId: string): string | undefined {
  return ARMADILHAS.find(a => a.modelos.includes(modeloId) && (!a.tarefas.length || a.tarefas.includes(tarefaId)))?.motivo
}

/** O aviso de fatos vale quando a tarefa lida com nomes, datas e números e o modelo é um Opus abaixo do max. */
export function pedeRevisaoDeFatos(modeloId: string, tarefaId: string): boolean {
  return FATOS.modelos.includes(modeloId) && FATOS.tarefas.includes(tarefaId)
}

const usd = (n: number) => `US$ ${n.toFixed(2).replace('.', ',')}`
/** O GPT não roda dentro do Claude Code: aparece como indicação, nunca como troca. */
const rotuloModelo = (m: Modelo) => (m.familia === 'gpt' ? `${m.nome} (fora do Claude Code)` : m.nome)

/** A linha que o mod mostra no cartão do esforço: a tarefa e o que cada classe indica. */
export function recomendar(pedido: string): string {
  const tarefa = detectarTarefa(pedido)
  const partes = classesDe(tarefa).map(s => `${ROTULO[s.classe]} ${rotuloModelo(s.modelo)} ${usd(s.modelo.custo)}`)
  const avisos: string[] = []
  for (const { modelo } of classesDe(tarefa)) {
    const armadilha = armadilhaDe(modelo.id, tarefa.id)
    if (armadilha) avisos.push(`evite ${modelo.nome}: ${armadilha}`)
    if (pedeRevisaoDeFatos(modelo.id, tarefa.id)) avisos.push(`${modelo.nome}: ${FATOS.motivo}`)
  }
  if (tarefa.observacao) avisos.push(tarefa.observacao)
  return [`Tarefa: ${tarefa.nome}`, partes.join(' · '), ...avisos].filter(Boolean).join(' · ')
}
