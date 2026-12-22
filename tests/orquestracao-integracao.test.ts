import { describe, expect, mock, test } from 'claude-code/testing'
import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { idDoPlano } from '../hooks/orquestracao'

// Orquestração por fases: o juiz marca projeto, a instrução entra ao lado do pedido, a linha
// [fase: …] vira a base da sessão, o estado das fases vai para arquivo e a opção do painel persiste.

const OPTIONS = { options: { layout: 'minimal', judge: 'haiku' } } as never
const SESSION_MODEL = 'claude-opus-5-6'
const USAGE = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }
const RODAPE = { plugin: 'ipm-esforco', surface: 'desktop', component: 'SessionMode', props: { modes: [] } } as never
const FAIXA = {
  plugin: 'ipm-esforco',
  surface: 'desktop',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as never

type Msg = { role: string; text: string }

/** A pasta de um plano como o mod grava: o nome legível e o identificador do plano (raiz `/proj` nos testes). */
const pastaPlano = (projeto: string, slug: string) => `/casa/.claude/ipm-esforco/fases/${slug}-${idDoPlano(projeto, '/proj')}`

function engine(on: On, opts: { mensagens?: Msg[]; arquivos?: Record<string, string>; pastas?: Record<string, string[]>; falhas?: { lista?: boolean; grava?: boolean; modelo?: boolean; semTroca?: boolean; leitura?: string[] } } = {}) {
  const arquivos = opts.arquivos ?? {}
  let modelo = SESSION_MODEL
  const contextos: (readonly string[] | undefined)[] = []
  const gravados: { path: string; text: string }[] = []
  const esforcos: unknown[] = []
  const modelosDosPassos: string[] = []
  esforcosPorOn.set(on, esforcos)
  on('turn.step', async function* (_$, e) {
    esforcos.push(e.effort)
    modelosDosPassos.push(String(e.model))
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  on('turn.complete', () => ({ text: '' }) as never)
  mock.store(on)
  mock.clock(on)
  mock.env(on, { IPM_EFFORT_MODEL_UI: '1', HOME: '/casa' })
  on('prompt.submit', (_$, e) => {
    contextos.push(e.context)
    return { text: e.text }
  })
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }) as never)
  on('session.messages', () => ({ value: opts.mensagens ?? [] }) as never)
  on('session.model', () => ({ value: modelo }))
  on('session.id', () => ({ value: 'sessao-1' }) as never)
  on('session.root', () => ({ value: '/proj' }) as never)
  const trocas: string[] = []
  on('command.run', (_$, e) => {
    if (e.command === 'model') {
      trocas.push(String(e.args))
      if (opts.falhas?.modelo) throw new Error('falhou')
      if (!opts.falhas?.semTroca) modelo = `claude-${e.args}-5-5`
    }
    return { text: 'ok' }
  })
  on('fs.read', (_$, e) => {
    if (opts.falhas?.leitura?.includes(String(e.path))) throw new Error('EACCES')
    if (!(String(e.path) in arquivos)) throw new Error('ENOENT')
    return { value: arquivos[String(e.path)] } as never
  })
  on('fs.exists', (_$, e) => ({ value: String(e.path) in (opts.pastas ?? {}) || String(e.path) in arquivos }) as never)
  on('fs.list', (_$, e) => {
    if (opts.falhas?.lista) throw new Error('EACCES')
    // Um nome terminado em `/` é uma pasta.
    return { value: (opts.pastas?.[String(e.path)] ?? []).map(n => ({ name: n.replace(/\/$/, ''), kind: n.endsWith('/') ? 'dir' : 'file', size: 1, mtimeMs: 0, isLink: false })) } as never
  })
  on('fs.write', (_$, e) => {
    if (opts.falhas?.grava && String(e.path).includes('/fases/')) throw new Error('EACCES')
    arquivos[String(e.path)] = String(e.text)
    gravados.push({ path: String(e.path), text: String(e.text) })
    return { value: undefined } as never
  })
  return { contextos, gravados, trocas, modelosDosPassos, modeloAtual: () => modelo }
}

function juiz(on: On, resposta: Record<string, unknown>) {
  const perguntas: string[] = []
  on('model.complete', (_$, e) => {
    perguntas.push(e.prompt)
    return { value: { isAnswered: true as const, text: JSON.stringify(resposta), usage: USAGE } }
  })
  return perguntas
}

const esforcosPorOn = new WeakMap<On, unknown[]>()

/** Esforços que chegaram a cada passo do turno (o `engine` registra o `turn.step`). */
function passos(on: On) {
  return esforcosPorOn.get(on) ?? []
}

async function pedir($: Engine, text: string, modelo = SESSION_MODEL) {
  await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
  for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: modelo, effort: 'high', messageCount: 1 })) {
    // Consome o stream até a requisição chegar ao mock.
  }
}

async function fimDoTurno($: Engine) {
  await $.turn.complete({ turnId: 't1', answer: '', durationMs: 1, isAborted: false, reason: 'completed' } as never)
}

const desenho = async (ui: { drawn: () => Promise<unknown> }) => JSON.stringify(await ui.drawn())

describe('orquestração · juiz e instrução', () => {
  for (const pedido of ['monta um site', 'cria um sistema', 'lote de 5 vídeos']) {
    test(`o juiz marca projeto e a instrução entra: "${pedido}"`, OPTIONS, async ($, on) => {
      const { contextos } = engine(on)
      const perguntas = juiz(on, { model: 'opus', effort: 'high', why: 'projeto grande', projeto: true })
      await pedir($, pedido)
      expect(perguntas).toHaveLength(1)
      expect(perguntas[0]).toContain(pedido)
      expect(contextos.at(-1)?.join('\n')).toContain('orquestração por fases')
      expect(contextos.at(-1)?.join('\n')).toMatch(/\[fase: <Área> · <Projeto> · <modelo> · <esforço> · plano '[a-z0-9]{6}'\]/)
      const rodape = await $.ui.mount(RODAPE)
      expect(await desenho(rodape)).toContain('Projeto em fases')
      await rodape.unmount()
    })
  }

  for (const pedido of ['ajusta o título', 'qual o horário?']) {
    test(`pedido rápido nunca recebe a instrução: "${pedido}"`, OPTIONS, async ($, on) => {
      const { contextos } = engine(on)
      juiz(on, { model: 'opus', effort: 'low', why: 'rápido', projeto: true })
      await pedir($, pedido)
      expect(contextos.at(-1)?.join('\n') ?? '').not.toContain('orquestração por fases')
      const rodape = await $.ui.mount(RODAPE)
      expect(await desenho(rodape)).not.toContain('Projeto em fases')
      await rodape.unmount()
    })
  }

  test('o juiz diz que não é projeto: nada entra', OPTIONS, async ($, on) => {
    const { contextos } = engine(on)
    juiz(on, { model: 'opus', effort: 'medium', why: 'texto', projeto: false })
    await pedir($, 'escreve um resumo da reunião de ontem com os pontos principais')
    expect(contextos.at(-1)?.join('\n') ?? '').not.toContain('orquestração por fases')
  })

  test('com a opção desligada, um projeto não recebe a instrução', { options: { layout: 'minimal', orquestracao: 'off' } } as never, async ($, on) => {
    const { contextos } = engine(on)
    juiz(on, { model: 'opus', effort: 'high', why: 'projeto', projeto: true })
    await pedir($, 'monta um site')
    expect(contextos.at(-1)?.join('\n') ?? '').not.toContain('orquestração por fases')
  })

  test('a tabela do arquivo local substitui a genérica na instrução', OPTIONS, async ($, on) => {
    const local = { orquestracao: { papeis: [{ papel: 'Mecânico local', modelo: 'haiku', esforco: 'low' }], regras: ['Orientação local de teste.'] } }
    const { contextos } = engine(on, { arquivos: { '/casa/.claude/ipm-esforco/perfil-video.json': JSON.stringify(local) } })
    juiz(on, { model: 'opus', effort: 'high', why: 'projeto', projeto: true })
    await pedir($, 'cria um sistema')
    const t = contextos.at(-1)?.join('\n') ?? ''
    expect(t).toContain('- Mecânico local: Haiku · Low')
    expect(t).toContain('Orientação local de teste.')
    expect(t).not.toContain('Execução: Sonnet · Medium')
  })
})

describe('orquestração · sessão de fase', () => {
  test('a linha da fase é a base: sem risco, o juiz nem é chamado; com risco, só sobe', OPTIONS, async ($, on) => {
    const { gravados } = engine(on)
    const perguntas = juiz(on, { model: 'opus', effort: 'high', why: 'publicação' })
    const esforcos = passos(on)
    await pedir($, '[fase: Design · Site da Loja · Sonnet · Medium]\nfaça o layout da home')
    expect(perguntas).toHaveLength(0)
    await pedir($, 'ajusta o espaçamento do topo da página inicial')
    expect(perguntas).toHaveLength(0)
    await pedir($, 'publica a página no ar')
    expect(perguntas).toHaveLength(1)
    expect(esforcos).toEqual(['medium', 'medium', 'high'])
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('Fase: Design · Sonnet · Medium')
    await rodape.unmount()
    const arquivo = gravados.filter(g => g.path === `${pastaPlano('Site da Loja', 'site-da-loja')}/sessao-1.json`).at(-1)
    expect(arquivo).toBeDefined()
    expect(JSON.parse(arquivo!.text)).toMatchObject({ area: 'Design', projeto: 'Site da Loja', modelo: 'sonnet', esforco: 'medium', estado: 'rodando', plano: idDoPlano('Site da Loja', '/proj') })
  })

  test('a fase lida pela primeira mensagem da conversa; fim do turno grava parada', OPTIONS, async ($, on) => {
    const { gravados } = engine(on, { mensagens: [{ role: 'user', text: '[fase: Revisão · Loja · Sonnet · High]\nrevise tudo' }, { role: 'assistant', text: 'ok' }] })
    juiz(on, { model: 'opus', effort: 'low', why: 'x' })
    const esforcos = passos(on)
    await pedir($, 'segue com a próxima tela')
    expect(esforcos).toEqual(['high'])
    await fimDoTurno($)
    expect(JSON.parse(gravados.filter(g => g.path.includes('/fases/')).at(-1)!.text).estado).toBe('parada')
  })

  test('brief aberto pelo app (envelope Background/Task, fora do composer): a fase entra no fim do primeiro turno', OPTIONS, async ($, on) => {
    const brief = 'Background (from the session that started this one):\nContexto.\n\nTask:\n[fase: Teste · Loja · Haiku · Low]\n\nconfere os links'
    const { gravados } = engine(on, { mensagens: [{ role: 'user', text: brief }, { role: 'assistant', text: 'ok' }] })
    juiz(on, { model: 'opus', effort: 'high', why: 'x' })
    await $.prompt.submit({ text: brief, wait: false, origin: { kind: 'peer' } } as never)
    await fimDoTurno($)
    const vinculo = gravados.filter(g => g.path.includes('/sessoes/')).at(-1)
    expect(JSON.parse(vinculo!.text).fase).toEqual({ area: 'Teste', projeto: 'Loja', modelo: 'haiku', esforco: 'low' })
    expect(JSON.parse(gravados.filter(g => g.path.includes('/fases/')).at(-1)!.text).estado).toBe('parada')
  })

  test('numa fase, um projeto novo não recebe a instrução', OPTIONS, async ($, on) => {
    const { contextos } = engine(on)
    juiz(on, { model: 'opus', effort: 'high', why: 'x', projeto: true })
    await pedir($, '[fase: Execução · Loja · Sonnet · Medium]\nmonta um site da loja inteiro')
    expect(contextos.at(-1)?.join('\n') ?? '').not.toContain('orquestração por fases')
  })
})

describe('orquestração · orquestradora', () => {
  test('lê as fases dos projetos do plano e mostra a contagem', OPTIONS, async ($, on) => {
    const pasta = pastaPlano('Site da Loja', 'site-da-loja')
    const estado = (area: string, e: string) => JSON.stringify({ area, projeto: 'Site da Loja', modelo: 'sonnet', esforco: 'medium', estado: e, data: '2026-12-11T12:00:00.000Z', plano: idDoPlano('Site da Loja', '/proj') })
    engine(on, {
      mensagens: [
        { role: 'user', text: 'monta um site da loja' },
        { role: 'assistant', text: '[fase: Design · Site da Loja · Sonnet · Medium]\n[fase: Revisão · Site da Loja · Sonnet · High]' },
      ],
      pastas: { [pasta]: ['a.json', 'b.json', 'c.json', 'd.json', 'nota.txt'] },
      arquivos: { [`${pasta}/a.json`]: estado('Design', 'rodando'), [`${pasta}/b.json`]: estado('Revisão', 'fechada'), [`${pasta}/c.json`]: estado('Teste', 'fechada'), [`${pasta}/d.json`]: estado('Dados', 'parada') },
    })
    juiz(on, { model: 'opus', effort: 'medium', why: 'x', projeto: false })
    await pedir($, 'ok, pode abrir as sessões')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('IPM Effort · 4 fases · 1 rodando · 2 fechadas')
    await rodape.unmount()
  })

  test('a faixa padrão também mostra o selo', { options: { judge: 'haiku' } } as never, async ($, on) => {
    engine(on)
    juiz(on, { model: 'opus', effort: 'high', why: 'projeto', projeto: true })
    await pedir($, 'monta um site')
    const faixa = await $.ui.mount(FAIXA)
    expect(await desenho(faixa)).toContain('Projeto em fases')
    await faixa.unmount()
  })
})

describe('orquestração · painel', () => {
  test('"Sugerir orquestração" vem ligada e a troca persiste', OPTIONS, async ($, on) => {
    engine(on)
    const salvos: { key: string; value: unknown }[] = []
    on('config.set', (_$, e) => {
      salvos.push({ key: e.key, value: e.value })
      return { value: e.value } as never
    })
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const guia = await $.ui.mount(FAIXA)
    await guia.press({ key: 'setup-close' })
    await guia.unmount()
    await $.command.run({ command: 'esforco', args: 'settings' } as never)
    const painel = await $.ui.mount(FAIXA)
    expect(await desenho(painel)).toContain('Sugerir orquestração: Ligado')
    await painel.press({ key: 'settings-orquestracao-switch' })
    expect(await desenho(painel)).toContain('Sugerir orquestração: Desligado')
    await painel.press({ key: 'settings-save' })
    expect(salvos).toContainEqual({ key: 'ipm-esforco.orquestracao', value: 'off' })
    await painel.unmount()
  })
})

// ---------- Fase, selo e contagem na sessão ----------

const estadoDe = (projeto: string, area: string, e: string, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ area, projeto, modelo: 'sonnet', esforco: 'medium', estado: e, data: '2026-12-11T12:00:00.000Z', plano: idDoPlano(projeto, '/proj'), ...extra })

describe('orquestração · fase, selo e contagem na sessão', () => {
  test('o cabeçalho "Revisão" não é risco: o juiz só sobe pelo corpo do pedido', OPTIONS, async ($, on) => {
    engine(on)
    const perguntas = juiz(on, { model: 'opus', effort: 'max', why: 'x' })
    const esforcos = passos(on)
    await pedir($, '[fase: Revisão · Loja · Sonnet · High]\najusta o texto do rodapé')
    expect(perguntas).toHaveLength(0)
    expect(esforcos).toEqual(['high'])
  })

  test('nível pedido por nome no corpo não impede o modelo da fase no primeiro pedido', OPTIONS, async ($, on) => {
    const { trocas, modelosDosPassos } = engine(on)
    juiz(on, { model: 'opus', effort: 'low', why: 'x' })
    await pedir($, '[fase: Design · Loja · Sonnet · Medium]\nfaça o layout da home com max effort')
    // O host não roda /model dentro do envio: o primeiro pedido já sai no modelo da fase e a conversa troca no fim do turno.
    expect(modelosDosPassos[0]).toContain('sonnet')
    expect(trocas).toEqual([])
    await fimDoTurno($)
    expect(trocas).toEqual(['sonnet'])
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('Fase: Design · Sonnet · Medium · agora Sonnet · Max (pedido por nome)')
    await rodape.unmount()
  })

  test('troca de modelo que falha: o rodapé mostra o modelo que ficou', OPTIONS, async ($, on) => {
    const { trocas } = engine(on, { falhas: { modelo: true } })
    juiz(on, { model: 'opus', effort: 'low', why: 'x' })
    await pedir($, '[fase: Design · Loja · Sonnet · Medium]\nfaça o layout da home com max effort')
    await fimDoTurno($)
    expect(trocas).toEqual(['sonnet'])
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('agora Opus · Max (pedido por nome)')
    await rodape.unmount()
  })

  test('primeiro pedido da fase sem nível no corpo: sai no modelo da fase e a conversa troca no fim do turno', OPTIONS, async ($, on) => {
    const { trocas, modelosDosPassos, modeloAtual } = engine(on)
    juiz(on, { model: 'opus', effort: 'low', why: 'x' })
    await pedir($, '[fase: Design · Loja · Sonnet · Medium]\nfaça o layout da home')
    expect(modelosDosPassos[0]).toContain('sonnet')
    expect(trocas).toEqual([])
    await fimDoTurno($)
    expect(trocas).toEqual(['sonnet'])
    // O par que roda é o da fase: o selo mostra só a fase, sem o "agora".
    const rodape = await $.ui.mount(RODAPE)
    const texto = await desenho(rodape)
    expect(texto).toContain('Fase: Design · Sonnet · Medium')
    expect(texto).not.toContain('agora')
    await pedir($, 'ok', modeloAtual())
    expect(modelosDosPassos.at(-1)).toContain('sonnet')
    await rodape.unmount()
  })

  test('mudar só o esforço entre passos preserva o Sonnet da fase e a troca agendada', OPTIONS, async ($, on) => {
    const { trocas, modelosDosPassos, modeloAtual } = engine(on)
    await pedir($, '[fase: Design · Loja · Sonnet · Medium]\nfaça o layout')
    for await (const _ of $.turn.step({ turnId: 't1', index: 1, model: SESSION_MODEL, effort: 'low', messageCount: 2 })) {
      // Segundo passo do mesmo turno após a mudança no seletor de esforço.
    }
    expect(modelosDosPassos).toEqual([expect.stringContaining('sonnet'), expect.stringContaining('sonnet')])
    expect(passos(on)).toEqual(['medium', 'low'])
    await fimDoTurno($)
    expect(trocas).toEqual(['sonnet'])
    expect(modeloAtual()).toContain('sonnet')
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('agora Sonnet · Low (escolha no aplicativo)')
    await rodape.unmount()
  })

  test('troca da regra que falha no fim do turno: o rodapé volta ao modelo que ficou', OPTIONS, async ($, on) => {
    engine(on, { falhas: { modelo: true } })
    juiz(on, { model: 'opus', effort: 'low', why: 'x' })
    await pedir($, '[fase: Design · Loja · Sonnet · Medium]\nfaça o layout da home')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('agora Opus · Medium')
    await rodape.unmount()
  })

  test('o comando que responde sem trocar mantém o modelo efetivo no rodapé', OPTIONS, async ($, on) => {
    engine(on, { falhas: { semTroca: true } })
    await pedir($, '[fase: Design · Loja · Sonnet · Medium]\nfaça o layout')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('agora Opus · Medium')
    await rodape.unmount()
  })

  const ECONOMIA = { options: { layout: 'default', modelAuto: 'on' } } as never
  test('Manter cancela a troca agendada até o próximo passo', ECONOMIA, async ($, on) => {
    const { trocas, modelosDosPassos } = engine(on)
    const faixa = await $.ui.mount({ ...FAIXA as object, surface: 'terminal' } as never)
    await faixa.press({ key: 'auto-model' })
    await pedir($, '[fase: Design · Loja · Sonnet · Medium]\nfaça o layout')
    await faixa.redraw()
    await faixa.press({ key: 'decline' })
    await fimDoTurno($)
    expect(trocas).toEqual([])
    await pedir($, 'ok')
    expect(modelosDosPassos.at(-1)).toContain('opus')
    await faixa.unmount()
  })

  test('depois da recusa do motor o ok usa o modelo exibido', { options: { layout: 'minimal', modelAuto: 'on' } } as never, async ($, on) => {
    const { modelosDosPassos } = engine(on, { falhas: { modelo: true } })
    await pedir($, '[fase: Design · Loja · Sonnet · Medium]\nfaça o layout')
    await fimDoTurno($)
    await pedir($, 'ok')
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('agora Opus · Medium')
    expect(modelosDosPassos.at(-1)).toContain('opus')
    await rodape.unmount()
  })

  test('alta por risco no mesmo modelo: o rodapé diz o risco, não o modelo do chat', OPTIONS, async ($, on) => {
    engine(on)
    juiz(on, { model: 'opus', effort: 'high', why: 'x' })
    await pedir($, '[fase: Código · Loja · Opus · Medium]\nrevise o checkout')
    const rodape = await $.ui.mount(RODAPE)
    const texto = await desenho(rodape)
    expect(texto).toContain('agora Opus · High (risco de revisão)')
    expect(texto).not.toContain('modelo do chat')
    await rodape.unmount()
  })

  test('quando Mín/Máx limitam o par, o rodapé diz o par que roda', { options: { layout: 'minimal', judge: 'haiku', effortCeiling: 'medium' } } as never, async ($, on) => {
    engine(on)
    juiz(on, { model: 'opus', effort: 'high', why: 'x' })
    const esforcos = passos(on)
    await pedir($, '[fase: Design · Loja · Opus · High]\nfaça o layout da home')
    expect(esforcos).toEqual(['medium'])
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('Fase: Design · Opus · High · agora Opus · Medium (configurações)')
    await rodape.unmount()
  })

  test('um arquivo de outro plano na pasta não entra na contagem', OPTIONS, async ($, on) => {
    const pasta = pastaPlano('Site da Loja', 'site-da-loja')
    engine(on, {
      mensagens: [{ role: 'user', text: 'monta um site da loja' }, { role: 'assistant', text: '[fase: Design · Site da Loja · Sonnet · Medium]' }],
      pastas: { [pasta]: ['a.json', 'b.json'] },
      arquivos: { [`${pasta}/a.json`]: estadoDe('Site da Loja', 'Design', 'rodando'), [`${pasta}/b.json`]: estadoDe('Site da Loja', 'Revisão', 'fechada', { plano: idDoPlano('Site da Loja', '/outra') }) },
    })
    juiz(on, { model: 'opus', effort: 'medium', why: 'x', projeto: false })
    await pedir($, 'ok, pode abrir as sessões')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('IPM Effort · 1 fase · 1 rodando · 0 fechadas · contagem incompleta')
    await rodape.unmount()
  })

  test('o selo fica enquanto a pessoa decide, e sai quando ela encerra a proposta', OPTIONS, async ($, on) => {
    const mensagens: Msg[] = []
    engine(on, { mensagens })
    let projeto = true
    on('model.complete', () => ({ value: { isAnswered: true as const, text: JSON.stringify({ model: 'opus', effort: 'high', why: 'x', projeto }), usage: USAGE } }))
    await pedir($, 'monta um site da loja com carrinho')
    mensagens.push({ role: 'user', text: 'monta um site da loja com carrinho' }, { role: 'assistant', text: 'Plano:\n- [fase: Design · Site da Loja · Sonnet · Medium]' })
    await fimDoTurno($)
    projeto = false
    await pedir($, 'quais fases dá pra juntar?')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('Projeto em fases')
    await pedir($, 'cancela o plano, vou fazer aqui mesmo')
    await fimDoTurno($)
    expect(await desenho(rodape)).toContain('Projeto em fases')
    await pedir($, 'cancela o plano')
    await fimDoTurno($)
    expect(await desenho(rodape)).not.toContain('Projeto em fases')
    await rodape.unmount()
  })

  test('uma gravação recusada aparece no rodapé da fase', OPTIONS, async ($, on) => {
    engine(on, { falhas: { grava: true } })
    juiz(on, { model: 'opus', effort: 'high', why: 'x' })
    await pedir($, '[fase: Design · Loja · Opus · High]\nfaça o layout da home')
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('estado não gravado')
    await rodape.unmount()
  })

  test('uma pasta que não lista deixa a contagem incompleta, não vazia', OPTIONS, async ($, on) => {
    const pasta = pastaPlano('Site da Loja', 'site-da-loja')
    engine(on, {
      mensagens: [{ role: 'user', text: 'monta um site da loja' }, { role: 'assistant', text: '[fase: Design · Site da Loja · Sonnet · Medium]' }],
      pastas: { [pasta]: ['a.json'] },
      falhas: { lista: true },
    })
    juiz(on, { model: 'opus', effort: 'medium', why: 'x', projeto: false })
    await pedir($, 'ok, pode abrir as sessões')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('IPM Effort · contagem de fases incompleta')
    await rodape.unmount()
  })

  test('uma sessão longa recupera a fase pelo vínculo, sem o brief na janela', OPTIONS, async ($, on) => {
    const vinculo = JSON.stringify({ fase: { area: 'Design', projeto: 'Loja', modelo: 'sonnet', esforco: 'medium' } })
    engine(on, {
      mensagens: [{ role: 'user', text: 'segue com a próxima tela' }, { role: 'assistant', text: 'ok' }],
      arquivos: { '/casa/.claude/ipm-esforco/sessoes/sessao-1.json': vinculo },
    })
    const perguntas = juiz(on, { model: 'opus', effort: 'max', why: 'x' })
    const esforcos = passos(on)
    await pedir($, 'agora a tela de contato')
    expect(perguntas).toHaveLength(0)
    expect(esforcos).toEqual(['medium'])
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('Fase: Design · Sonnet · Medium')
    await rodape.unmount()
  })

  test('a orquestradora conta pelos projetos guardados quando o plano sai da janela', OPTIONS, async ($, on) => {
    const pasta = pastaPlano('Site da Loja', 'site-da-loja')
    engine(on, {
      mensagens: [{ role: 'user', text: 'e a fase de revisão?' }],
      arquivos: {
        '/casa/.claude/ipm-esforco/sessoes/sessao-1.json': JSON.stringify({ projetos: ['Site da Loja'] }),
        [`${pasta}/a.json`]: estadoDe('Site da Loja', 'Design', 'fechada'),
      },
      pastas: { [pasta]: ['a.json'] },
    })
    juiz(on, { model: 'opus', effort: 'medium', why: 'x', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('IPM Effort · 1 fase · 0 rodando · 1 fechada')
    await rodape.unmount()
  })

  test('a fase achada no brief vira vínculo gravado pelo id da sessão', OPTIONS, async ($, on) => {
    const { gravados } = engine(on)
    juiz(on, { model: 'opus', effort: 'high', why: 'x' })
    await pedir($, '[fase: Design · Loja · Sonnet · Medium]\nfaça o layout')
    const v = gravados.find(g => g.path === '/casa/.claude/ipm-esforco/sessoes/sessao-1.json')
    expect(JSON.parse(v!.text)).toEqual({ fase: { area: 'Design', projeto: 'Loja', modelo: 'sonnet', esforco: 'medium' } })
  })

  test('duas propostas com o mesmo nome na mesma raiz não dividem a contagem', OPTIONS, async ($, on) => {
    const outra = `/casa/.claude/ipm-esforco/fases/loja-${idDoPlano('Loja', '/proj', 'bbbb22')}`
    const esta = `/casa/.claude/ipm-esforco/fases/loja-${idDoPlano('Loja', '/proj', 'aaaa11')}`
    engine(on, {
      mensagens: [{ role: 'user', text: 'monta a loja' }, { role: 'assistant', text: '[fase: Design · Loja · Sonnet · Medium · plano bbbb22]' }, { role: 'assistant', text: '- [fase: Design · Loja · Sonnet · Medium · plano aaaa11]' }],
      arquivos: {
        [`${outra}/x.json`]: estadoDe('Loja', 'Design', 'fechada', { plano: idDoPlano('Loja', '/proj', 'bbbb22'), proposta: 'bbbb22' }),
        [`${esta}/y.json`]: estadoDe('Loja', 'Design', 'rodando', { plano: idDoPlano('Loja', '/proj', 'aaaa11'), proposta: 'aaaa11' }),
      },
      pastas: { [outra]: ['x.json'], [esta]: ['y.json'] },
    })
    juiz(on, { model: 'opus', effort: 'medium', why: 'x', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('IPM Effort · 1 fase · 1 rodando · 0 fechadas')
    await rodape.unmount()
  })

  test('as fases anteriores deixam visível a nova proposta durante uma consulta', OPTIONS, async ($, on) => {
    const pasta = pastaPlano('Loja', 'loja')
    engine(on, {
      arquivos: {
        '/casa/.claude/ipm-esforco/sessoes/sessao-1.json': JSON.stringify({ planos: [{ projeto: 'Loja' }], pendente: 'cccc33' }),
        [`${pasta}/a.json`]: estadoDe('Loja', 'Design', 'fechada'),
      },
      pastas: { [pasta]: ['a.json'] },
    })
    juiz(on, { model: 'opus', effort: 'medium', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('Projeto em fases')
    await pedir($, 'como cancelo o plano?')
    await fimDoTurno($)
    expect(await desenho(rodape)).toContain('Projeto em fases')
    await rodape.unmount()
  })

  test('cancelar a proposta mais recente recupera a fase anterior inclusive ao reabrir', OPTIONS, async ($, on) => {
    const plano = idDoPlano('Loja', '/proj', 'aaaa11')
    const pasta = `/casa/.claude/ipm-esforco/fases/loja-${plano}`
    const vinculo = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const arquivos = {
      [vinculo]: JSON.stringify({ planos: [{ projeto: 'Loja', proposta: 'aaaa11' }], pendente: 'bbbb22' }),
      [`${pasta}/a.json`]: estadoDe('Loja', 'Design', 'rodando', { plano, proposta: 'aaaa11' }),
    }
    engine(on, {
      mensagens: [
        { role: 'user', text: 'monta outra loja' },
        { role: 'assistant', text: '[fase: Design · Loja · Sonnet · Medium · plano bbbb22]' },
      ],
      arquivos, pastas: { [pasta]: ['a.json'] },
    })
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    juiz(on, { model: 'opus', effort: 'medium', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('Projeto em fases')
    await pedir($, 'cancela o plano')
    await fimDoTurno($)
    expect(await desenho(rodape)).toContain('1 fase · 1 rodando · 0 fechadas')
    await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true } as never)
    expect(await desenho(rodape)).toContain('1 fase · 1 rodando · 0 fechadas')
    await rodape.unmount()
  })

  test('cancelar C depois de propor B e C sem abrir fases recupera A inclusive ao reabrir', OPTIONS, async ($, on) => {
    const propostaA = 'aaaa11'
    const plano = idDoPlano('Loja', '/proj', propostaA)
    const pasta = `/casa/.claude/ipm-esforco/fases/loja-${plano}`
    const vinculo = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const arquivos = {
      [vinculo]: JSON.stringify({ planos: [{ projeto: 'Loja', proposta: propostaA }] }),
      [`${pasta}/a.json`]: estadoDe('Loja', 'Design', 'rodando', { plano, proposta: propostaA }),
    }
    const mensagens: Msg[] = [{ role: 'user', text: 'como está a loja?' }]
    engine(on, { arquivos, mensagens, pastas: { [pasta]: ['a.json'] } })
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    juiz(on, { model: 'opus', effort: 'medium', projeto: true })
    await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true } as never)
    const rodape = await $.ui.mount(RODAPE)
    const contagemA = '1 fase · 1 rodando · 0 fechadas'
    expect(await desenho(rodape)).toContain(contagemA)
    const ids = new Set([propostaA])
    for (const projeto of ['Catálogo', 'Estoque']) {
      const pedido = `Crie um sistema de ${projeto}`
      await pedir($, pedido)
      const id = JSON.parse(arquivos[vinculo]).pendente
      expect(id).toMatch(/^[a-z0-9]{6}$/)
      ids.add(id)
      mensagens.push({ role: 'user', text: pedido }, { role: 'assistant', text: `[fase: Design · ${projeto} · Sonnet · Medium · plano ${id}]` })
      await fimDoTurno($)
      expect(await desenho(rodape)).toContain('Projeto em fases')
    }
    expect(ids.size).toBe(3)
    await pedir($, 'Cancela')
    await fimDoTurno($)
    const aoCancelar = await desenho(rodape)
    await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true } as never)
    const aoReabrir = await desenho(rodape)
    expect(aoCancelar).toContain(contagemA)
    expect(aoReabrir).toContain(contagemA)
    await rodape.unmount()
  })

  test('a primeira leitura que falha avisa no selo até conseguir contar a fase', OPTIONS, async ($, on) => {
    const proposta = 'cccc33'
    const plano = idDoPlano('Loja', '/proj', proposta)
    const pasta = `/casa/.claude/ipm-esforco/fases/loja-${plano}`
    const caminho = `${pasta}/a.json`
    const vinculo = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const arquivos = {
      [vinculo]: JSON.stringify({ planos: [{ projeto: 'Loja', proposta }], pendente: proposta }),
      [caminho]: estadoDe('Loja', 'Design', 'rodando', { plano, proposta }),
    }
    const falhas = { leitura: [caminho] }
    engine(on, { arquivos, pastas: { [pasta]: ['a.json'] }, falhas })
    juiz(on, { model: 'opus', effort: 'medium', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    const aviso = await desenho(rodape)
    expect(aviso).toContain('Projeto em fases')
    expect(aviso).toContain('incompleta')
    expect(JSON.parse(arquivos[vinculo]).pendente).toBe(proposta)
    falhas.leitura = []
    await fimDoTurno($)
    const recuperado = await desenho(rodape)
    expect(recuperado).toContain('1 fase · 1 rodando · 0 fechadas')
    expect(recuperado).not.toContain('incompleta')
    expect(JSON.parse(arquivos[vinculo]).pendente).toBeUndefined()
    await rodape.unmount()
  })

  test('a proposta à espera do ok volta com a sessão reaberta, e "não cancele" não a encerra', OPTIONS, async ($, on) => {
    const { gravados } = engine(on, {
      mensagens: [{ role: 'user', text: 'monta um site' }, { role: 'assistant', text: 'plano proposto' }],
      arquivos: { '/casa/.claude/ipm-esforco/sessoes/sessao-1.json': JSON.stringify({ pendente: 'cccc33' }) },
    })
    juiz(on, { model: 'opus', effort: 'medium', why: 'x', projeto: false })
    await pedir($, 'não cancele o plano, só espera')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('Projeto em fases')
    await rodape.unmount()
    expect(gravados.some(g => g.path.endsWith('/sessoes/sessao-1.json') && JSON.parse(g.text).pendente !== 'cccc33')).toBe(false)
  })

  test('cancelar a proposta tira o selo e o vínculo esquece a proposta', OPTIONS, async ($, on) => {
    const { gravados } = engine(on, {
      mensagens: [{ role: 'user', text: 'monta um site' }, { role: 'assistant', text: 'plano proposto' }],
      arquivos: { '/casa/.claude/ipm-esforco/sessoes/sessao-1.json': JSON.stringify({ pendente: 'cccc33' }) },
    })
    juiz(on, { model: 'opus', effort: 'medium', why: 'x', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    const antes = await $.ui.mount(RODAPE)
    expect(await desenho(antes)).toContain('Projeto em fases')
    await antes.unmount()
    await pedir($, 'cancela o plano')
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).not.toContain('Projeto em fases')
    await rodape.unmount()
    const ultimo = gravados.filter(g => g.path.endsWith('/sessoes/sessao-1.json')).at(-1)
    expect(JSON.parse(ultimo!.text).pendente).toBeUndefined()
  })

  test('cancelar o envio do relatório preserva a proposta até o cancelamento do plano', OPTIONS, async ($, on) => {
    const vinculo = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const id = 'cccc33'
    const arquivos = { [vinculo]: JSON.stringify({ pendente: id }) }
    engine(on, { arquivos })
    juiz(on, { model: 'opus', effort: 'medium', projeto: false })
    const rodape = await $.ui.mount(RODAPE)
    await pedir($, 'Quero que você cancele o envio do relatório e mantenha o plano')
    await fimDoTurno($)
    expect(JSON.parse(arquivos[vinculo]).pendente).toBe(id)
    expect(await desenho(rodape)).toContain('Projeto em fases')
    await pedir($, 'Quero que você cancele o plano')
    await fimDoTurno($)
    expect(JSON.parse(arquivos[vinculo]).canceladas).toEqual([id])
    expect(await desenho(rodape)).not.toContain('Projeto em fases')
    await rodape.unmount()
  })

  test('continuar no chat conserva o vínculo até a pessoa cancelar todas as fases', OPTIONS, async ($, on) => {
    const vinculo = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const id = 'cccc33'
    const arquivos = { [vinculo]: JSON.stringify({ pendente: id }) }
    engine(on, { arquivos })
    juiz(on, { model: 'opus', effort: 'medium', projeto: false })
    const rodape = await $.ui.mount(RODAPE)
    await pedir($, 'não abra a proposta em outra janela, quero continuar por aqui')
    await fimDoTurno($)
    expect(JSON.parse(arquivos[vinculo]).pendente).toBe(id)
    expect(JSON.parse(arquivos[vinculo]).canceladas ?? []).not.toContain(id)
    expect(await desenho(rodape)).toContain('Projeto em fases')

    await pedir($, 'cancele todas as fases do plano')
    await fimDoTurno($)
    expect(JSON.parse(arquivos[vinculo]).pendente).toBeUndefined()
    expect(JSON.parse(arquivos[vinculo]).canceladas).toEqual([id])
    expect(await desenho(rodape)).not.toContain('Projeto em fases')
    await rodape.unmount()
  })

  test('um "não" sozinho conserva a proposta, mesmo depois de "quer que eu cancele?"', OPTIONS, async ($, on) => {
    const vinculo = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const id = 'cccc33'
    const arquivos = { [vinculo]: JSON.stringify({ pendente: id }) }
    engine(on, { arquivos })
    juiz(on, { model: 'opus', effort: 'medium', projeto: true })
    const rodape = await $.ui.mount(RODAPE)
    for (const resposta of ['não', 'Não quero']) {
      await pedir($, resposta)
      await fimDoTurno($)
      expect(JSON.parse(arquivos[vinculo]).pendente).toBe(id)
      expect(JSON.parse(arquivos[vinculo]).canceladas ?? []).not.toContain(id)
      expect(await desenho(rodape)).toContain('Projeto em fases')
    }
    await rodape.unmount()
  })

  test('um "não" sozinho não abre proposta nova quando o juiz marca projeto', OPTIONS, async ($, on) => {
    const vinculo = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const arquivos: Record<string, string> = {}
    engine(on, { arquivos })
    juiz(on, { model: 'opus', effort: 'medium', projeto: true })
    const rodape = await $.ui.mount(RODAPE)
    for (const resposta of ['não', 'Não quero']) {
      await pedir($, resposta)
      await fimDoTurno($)
      expect(arquivos[vinculo] ? JSON.parse(arquivos[vinculo]).pendente : undefined).toBeUndefined()
      expect(await desenho(rodape)).not.toContain('Projeto em fases')
    }
    await rodape.unmount()
  })

  test('quero que você cancele o plano encerra a proposta no rodapé e no vínculo', OPTIONS, async ($, on) => {
    const caminho = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const arquivos = { [caminho]: JSON.stringify({ pendente: 'cccc33' }) }
    engine(on, { arquivos })
    juiz(on, { model: 'opus', effort: 'medium', projeto: true })
    await pedir($, 'Quero que você cancele o plano')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).not.toContain('Projeto em fases')
    expect(JSON.parse(arquivos[caminho]).pendente).toBeUndefined()
    await rodape.unmount()
  })

  test('cancelar a única proposta permite persistir a próxima', OPTIONS, async ($, on) => {
    const caminho = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const arquivos = { [caminho]: JSON.stringify({ pendente: 'cccc33' }) }
    engine(on, { arquivos })
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    const resposta = { model: 'opus', effort: 'medium', projeto: false }
    juiz(on, resposta)
    await pedir($, 'como está?')
    await fimDoTurno($)
    await pedir($, 'cancela o plano')
    await fimDoTurno($)
    expect(JSON.parse(arquivos[caminho]).pendente).toBeUndefined()
    resposta.projeto = true
    await pedir($, 'crie um sistema de reservas com painel')
    expect(JSON.parse(arquivos[caminho]).pendente).toMatch(/^[a-z0-9]{6}$/)
    await $.session.start({ cwd: '/proj', surface: 'desktop', isInteractive: true } as never)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('Projeto em fases')
    await rodape.unmount()
  })

  test('arquivo de vínculo de zero bytes é preservado e sinalizado', OPTIONS, async ($, on) => {
    const caminho = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const arquivos = { [caminho]: '' }
    engine(on, { arquivos, mensagens: [{ role: 'assistant', text: '[fase: Design · Loja · Sonnet · Medium]' }] })
    juiz(on, { model: 'opus', effort: 'medium', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('contagem de fases incompleta')
    expect(arquivos[caminho]).toBe('')
    await rodape.unmount()
  })

  test('vínculo que existe e não se lê: nada o sobrescreve e a contagem fica incompleta', OPTIONS, async ($, on) => {
    const caminho = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    const { gravados } = engine(on, {
      mensagens: [{ role: 'assistant', text: '[fase: Design · Loja · Sonnet · Medium]' }, { role: 'user', text: 'e aí?' }],
      arquivos: { [caminho]: '{"planos":[{"projeto":"Outro"}]}' },
      falhas: { leitura: [caminho] },
    })
    juiz(on, { model: 'opus', effort: 'medium', why: 'x', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    expect(gravados.some(g => g.path === caminho)).toBe(false)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('contagem de fases incompleta')
    await rodape.unmount()
  })

  test('sessão de fase: o aviso do vínculo continua depois de um estado gravado com sucesso', OPTIONS, async ($, on) => {
    const caminho = '/casa/.claude/ipm-esforco/sessoes/sessao-1.json'
    engine(on, { arquivos: { [caminho]: 'quebrado' } })
    juiz(on, { model: 'opus', effort: 'high', why: 'x' })
    await pedir($, '[fase: Design · Loja · Opus · High]\nfaça o layout')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('vínculo não gravado')
    await rodape.unmount()
  })

  for (const falha of ['lista', 'leitura'] as const) {
    test(`a sessão recupera o estado após falha temporária de ${falha}`, OPTIONS, async ($, on) => {
      const base = '/casa/.claude/ipm-esforco/fases'
      const pasta = pastaPlano('Loja', 'loja')
      const caminho = `${pasta}/sessao-1.json`
      const falhas = { lista: falha === 'lista', leitura: falha === 'leitura' ? [caminho] : [] }
      const { gravados } = engine(on, {
        mensagens: [{ role: 'user', text: 'segue com a próxima tela' }],
        arquivos: { [caminho]: estadoDe('Loja', 'Design', 'parada') },
        pastas: { [base]: [pasta.slice(base.length + 1) + '/'] }, falhas,
      })
      juiz(on, { model: 'opus', effort: 'max', why: 'complexo' })
      await pedir($, 'faça a tela inicial')
      falhas.lista = false
      falhas.leitura = []
      await pedir($, 'faça a tela de contato')
      expect(gravados.some(g => g.path.endsWith('/sessoes/sessao-1.json') && JSON.parse(g.text).fase?.area === 'Design')).toBe(true)
      expect(passos(on).at(-1)).toBe('medium')
    })
  }

  test('uma falha de leitura conserva a última contagem e a leitura seguinte a atualiza', OPTIONS, async ($, on) => {
    const pasta = pastaPlano('Loja', 'loja')
    const caminho = `${pasta}/a.json`
    const arquivos = { [caminho]: estadoDe('Loja', 'Design', 'rodando') }
    const falhas = { leitura: [] as string[] }
    engine(on, {
      mensagens: [{ role: 'assistant', text: '[fase: Design · Loja · Sonnet · Medium]' }],
      arquivos, pastas: { [pasta]: ['a.json'] }, falhas,
    })
    juiz(on, { model: 'opus', effort: 'medium', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    falhas.leitura.push(caminho)
    arquivos[caminho] = estadoDe('Loja', 'Design', 'fechada')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    expect(await desenho(rodape)).toContain('1 fase · 1 rodando · 0 fechadas · contagem incompleta')
    falhas.leitura = []
    await fimDoTurno($)
    expect(await desenho(rodape)).toContain('1 fase · 0 rodando · 1 fechada')
    expect(await desenho(rodape)).not.toContain('incompleta')
    await rodape.unmount()
  })

  test('uma sessão gravada nas duas pastas só conta no formato atual', OPTIONS, async ($, on) => {
    const pasta = pastaPlano('Loja', 'loja')
    const antiga = '/casa/.claude/ipm-esforco/fases/loja'
    engine(on, {
      arquivos: {
        '/casa/.claude/ipm-esforco/sessoes/sessao-1.json': JSON.stringify({ planos: [{ projeto: 'Loja' }] }),
        [`${pasta}/a.json`]: estadoDe('Loja', 'Design', 'rodando'),
        [`${antiga}/a.json`]: estadoDe('Loja', 'Design', 'fechada', { plano: undefined }),
      },
      pastas: { [pasta]: ['a.json'], [antiga]: ['a.json'] },
    })
    juiz(on, { model: 'opus', effort: 'medium', projeto: false })
    await pedir($, 'como está?')
    await fimDoTurno($)
    const rodape = await $.ui.mount(RODAPE)
    const texto = await desenho(rodape)
    expect(texto).toContain('IPM Effort · 1 fase · 1 rodando · 0 fechadas')
    expect(texto).not.toContain('incompleta')
    await rodape.unmount()
  })

  test('a chave do painel tem nome e estado no botão', OPTIONS, async ($, on) => {
    engine(on)
    on('config.set', (_$, e) => ({ value: e.value }) as never)
    on('session.start', (_$, e) => ({ cwd: e.cwd }) as never)
    on('command.register', () => ({ value: undefined }) as never)
    await $.session.start({ cwd: '.', surface: 'desktop', isInteractive: true } as never)
    const guia = await $.ui.mount(FAIXA)
    await guia.press({ key: 'setup-close' })
    await guia.unmount()
    await $.command.run({ command: 'esforco', args: 'settings' } as never)
    const painel = await $.ui.mount(FAIXA)
    expect(await painel.findAll({ key: 'settings-orquestracao-switch', type: 'Button' })).toHaveLength(1)
    expect((await painel.find({ key: 'settings-orquestracao-switch' }))?.props.label).toBe('Sugerir orquestração (ligado)')
    await painel.press({ key: 'settings-orquestracao-switch' })
    expect((await painel.find({ key: 'settings-orquestracao-switch' }))?.props.label).toBe('Sugerir orquestração (desligado)')
    await painel.unmount()
  })
})
