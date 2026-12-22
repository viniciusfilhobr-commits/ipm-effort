import { describe, expect, mock, test } from 'claude-code/testing'
import type { EngineInterface, On } from 'claude-code'
import { register } from '../hooks/register'
import type { Engine } from 'claude-code/testing'

const COMANDO = { command: 'esforco', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } } as const
const SESSION_MODEL = 'claude-opus-5-6'
const OPTIONS = { options: { layout: 'minimal', judge: 'haiku' } } as never
const USAGE = { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }

function engine(on: On, env: Record<string, string> = {}, avisos: string[] = [], mensagens: { role: string; text: string }[] = [], modeloDaSessao = SESSION_MODEL) {
  mock.store(on)
  mock.clock(on)
  mock.env(on, { IPM_EFFORT_MODEL_UI: '1', ...env })
  on('prompt.submit', (_$, e) => ({ text: e.text }))
  on('ui.status', () => ({ value: undefined }))
  on('ui.toast', (_$, e) => { avisos.push(JSON.stringify(e)); return { value: undefined } as never })
  on('session.messages', () => ({ value: mensagens }) as never)
  on('session.model', () => ({ value: modeloDaSessao }))
  on('command.run', () => ({ text: 'ok' }))
}

function judgeSays(on: On, modelos?: string[]) {
  const asked: string[] = []
  on('model.complete', (_$, e) => {
    modelos?.push(e.model)
    asked.push(e.prompt)
    return {
      value: { isAnswered: true as const, text: '{"model":"opus","effort":"low","why":"explicação simples"}', usage: USAGE },
    }
  })
  return asked
}

async function submit($: Engine, text: string) {
  await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } })
}

function recordSteps(on: On) {
  const efforts: unknown[] = []
  on('turn.step', async function* (_$, e) {
    efforts.push(e.effort)
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
  })
  return efforts
}

async function step($: Engine) {
  for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: SESSION_MODEL, effort: 'high', messageCount: 1 })) {
    // Consome o stream até a requisição chegar ao mock.
  }
}

function recordSpawns(on: On) {
  const models: (string | undefined)[] = []
  on('agent.spawn', (_$, e) => {
    models.push(e.model)
    return { agentId: 'a1', model: e.model ?? SESSION_MODEL } as never
  })
  return models
}

describe('IPM Effort · integração', () => {
  test('um pedido sem regra é julgado pelo Haiku', OPTIONS, async ($, on) => {
    engine(on)
    const asked = judgeSays(on)
    const efforts = recordSteps(on)

    await submit($, 'explica como funciona o cache do prompt')
    await step($)

    expect(asked).toHaveLength(1)
    expect(asked[0]).toContain('explica como funciona o cache do prompt')
    expect(efforts).toEqual(['low'])
  })

  test('nível fixo no painel (Mín = Máx): toda mensagem roda nele, sem chamar o Haiku', { options: { layout: 'minimal', judge: 'haiku', effortFloor: 'high', effortCeiling: 'high' } } as never, async ($, on) => {
    engine(on)
    const asked = judgeSays(on)
    const efforts = recordSteps(on)

    await submit($, 'explica como funciona o cache do prompt')
    await step($)

    expect(asked).toHaveLength(0)
    expect(efforts).toEqual(['high'])
  })

  function respondeFable(on: On, resposta: string | null) {
    const perguntas: string[] = []
    on('tool.call', (_$, e) => {
      if (e.tool !== 'AskUserQuestion') return { result: 'ok', isError: false } as never
      const questions = (e as unknown as { questions: { question: string }[] }).questions
      const q = questions[0].question
      perguntas.push(q)
      if (resposta === null) return { deny: 'dispensado' } as never
      return { result: { questions, answers: { [q]: resposta } }, isError: false } as never
    })
    return perguntas
  }

  const spawnFable = ($: Engine, model?: string) =>
    $.agent.spawn({ subagentType: 'general-purpose', description: 'tarefa qualquer', prompt: 'tarefa qualquer', ...(model ? { model } : {}) } as never)

  test('Fable com veto local: menção não basta, o ok afirmativo libera', OPTIONS, async ($, on) => {
    engine(on)
    judgeSays(on)
    const perguntas = respondeFable(on, 'Usar o Fable')
    on('session.root', () => ({ value: '/proj' }))
    on('fs.read', (_$, e) => ({ value: e.path.endsWith('regras-esforco.json') ? '{"fableEmAgente":"barrar"}' : '' }))
    const models = recordSpawns(on)
    await submit($, 'explique o Fable')
    expect(await spawnFable($, 'fable')).toMatchObject({ deny: expect.stringContaining('Fable') })
    expect(models).toEqual([])
    await submit($, 'pode usar o Fable')
    expect(await spawnFable($, 'fable')).toMatchObject({ model: 'fable' })
    expect(models).toEqual(['fable'])
    expect(perguntas).toEqual([])
  })

  for (const [resposta, libera] of [['Usar o Fable', true], ['Não usar', false], [null, false]] as const) {
    test(`Fable nos perfis públicos: o guardião avisa e pede o ok (${resposta ?? 'diálogo fechado'})`, OPTIONS, async ($, on) => {
      engine(on)
      judgeSays(on)
      const perguntas = respondeFable(on, resposta)
      on('session.root', () => ({ value: '/proj' }))
      on('fs.read', () => ({ value: '' }))
      const models = recordSpawns(on)
      await submit($, 'explique DNS')
      const r = await spawnFable($, 'fable')
      expect(perguntas).toHaveLength(1)
      expect(perguntas[0]).toContain('Fable')
      if (libera) expect(r).toMatchObject({ model: 'fable' })
      else expect(r).toMatchObject({ deny: expect.stringContaining('não autorizou') })
      expect(models).toEqual(libera ? ['fable'] : [])
      // Outro modelo segue sem perguntar.
      expect(await spawnFable($, 'sonnet')).toMatchObject({ model: 'sonnet' })
      expect(perguntas).toHaveLength(1)
    })
  }

  test('Fable herdado do chat também passa pelo aviso', OPTIONS, async ($, on) => {
    engine(on, {}, [], [], 'claude-fable-5-2')
    judgeSays(on)
    const perguntas = respondeFable(on, 'Não usar')
    on('session.root', () => ({ value: '/proj' }))
    on('fs.read', () => ({ value: '' }))
    recordSpawns(on)
    await submit($, 'explique DNS')
    expect(await spawnFable($)).toMatchObject({ deny: expect.stringContaining('não autorizou') })
    expect(perguntas).toHaveLength(1)
  })

  test('Fable num fork: vale o modelo do pai, e o aviso aparece', OPTIONS, async ($, on) => {
    engine(on)
    judgeSays(on)
    const perguntas = respondeFable(on, 'Não usar')
    on('session.root', () => ({ value: '/proj' }))
    on('fs.read', () => ({ value: '' }))
    recordSpawns(on)
    await submit($, 'explique DNS')
    const r = await $.agent.spawn({ subagentType: 'fork', description: 'continua', prompt: 'continua', fork: true, parentModel: 'claude-fable-5-2' } as never)
    expect(r).toMatchObject({ deny: expect.stringContaining('não autorizou') })
    expect(perguntas).toHaveLength(1)
  })

  for (const [nome, definicao, pai] of [
    ['a definição fixa o Fable', '---\nname: pesquisador\nmodel: fable\n---\nPesquisa.', SESSION_MODEL],
    ['a definição herda e o pai está no Fable', '---\nname: pesquisador\nmodel: inherit\n---\nPesquisa.', 'claude-fable-5-2'],
  ] as const) {
    test(`Fable num agente sem modelo explícito: ${nome}`, OPTIONS, async ($, on) => {
      engine(on)
      judgeSays(on)
      const perguntas = respondeFable(on, 'Não usar')
      on('session.root', () => ({ value: '/proj' }))
      on('fs.read', (_$, e) => ({ value: e.path === '/proj/.claude/agents/pesquisador.md' ? definicao : '' }))
      recordSpawns(on)
      await submit($, 'explique DNS')
      const r = await $.agent.spawn({ subagentType: 'pesquisador', description: 'pesquisa', prompt: 'pesquisa', parentModel: pai } as never)
      expect(r).toMatchObject({ deny: expect.stringContaining('não autorizou') })
      expect(perguntas).toHaveLength(1)
    })
  }

  for (const [tipo, modelo, pedido] of [
    ['pacote:pesquisador', undefined, 'pesquise o assunto'],
    ['general-purpose', 'fable', 'explique quando usar o Fable'],
    ['general-purpose', 'fable', 'use o Fable para a revisão só depois do meu ok'],
  ] as const) {
    test(`consentimento incerto pede confirmação antes de lançar ${tipo}: ${pedido}`, OPTIONS, async ($, on) => {
      engine(on)
      judgeSays(on)
      const perguntas = respondeFable(on, 'Não usar')
      const lancados = recordSpawns(on)
      await submit($, pedido)
      const resposta = await $.agent.spawn({ subagentType: tipo, description: 'pesquisa', prompt: 'pesquise', parentModel: 'sonnet', model: modelo } as never)
      expect(resposta).toMatchObject({ deny: expect.stringContaining('Fable') })
      expect(perguntas).toHaveLength(1)
      expect(lancados).toHaveLength(0)
    })
  }

  test('o juiz avalia o serviço que gera títulos', OPTIONS, async ($, on) => {
    engine(on)
    const perguntas = judgeSays(on)
    await submit($, 'crie um serviço que gere títulos')
    expect(perguntas).toHaveLength(1)
  })

  test('pergunta sobre o Fable não conta como ok: o guardião pergunta', OPTIONS, async ($, on) => {
    engine(on)
    judgeSays(on)
    const perguntas = respondeFable(on, 'Não usar')
    on('session.root', () => ({ value: '/proj' }))
    on('fs.read', () => ({ value: '' }))
    recordSpawns(on)
    await submit($, 'quanto custa usar o Fable?')
    expect(await spawnFable($, 'fable')).toMatchObject({ deny: expect.stringContaining('não autorizou') })
    expect(perguntas).toHaveLength(1)
  })

  test('debug normaliza a etapa salva pelo guia antigo', async () => {
    // Injeta um snapshot legado na leitura do mesmo handler que atende /esforco debug.
    type Comando = (engine: EngineInterface, evento: typeof COMANDO & { args: string }) => Promise<{ text: string }>
    let comando!: Comando
    register(((evento: string, handler: Comando) => {
      if (evento === 'command.run') comando = handler
    }) as On, {})
    const estado = {
      state: { get: async ({ key }: { key: string }) => key === 'setupStep' ? { value: 'pick', version: 2 } : { version: 0 } },
      store: { get: async () => undefined },
    }
    const { text } = await comando(estado as unknown as EngineInterface, { ...COMANDO, args: 'debug' })
    expect(text).toContain('etapa do guia: perfil')
    expect(text).not.toContain('etapa do guia: pick')
  })

  test('/esforco regras valida as regras do perfil em uso', OPTIONS, async ($, on) => {
    engine(on)
    on('session.root', () => ({ value: '/proj' }))
    on('fs.read', () => ({ value: '' }))

    const result = await $.command.run({ ...COMANDO, args: 'regras' })

    expect(result.text).toContain('Nenhum problema nas regras')
  })
})

describe('IPM Effort · perfis', () => {
  test('troca manual: no perfil Roteiro, escrever um roteiro escolhe Medium no Sonnet sem chamar o juiz', { options: { layout: 'minimal', perfil: 'roteiro' } } as never, async ($, on) => {
    engine(on)
    const asked = judgeSays(on)
    const efforts = recordSteps(on)
    await submit($, 'escreve um roteiro de 30 segundos sobre sono')
    await step($)
    expect(asked).toHaveLength(0)
    expect(efforts).toEqual(['medium'])
  })

  test('troca manual: no perfil Roteiro, um pedido sem regra vai para o juiz', { options: { layout: 'minimal', perfil: 'roteiro' } } as never, async ($, on) => {
    engine(on)
    const asked = judgeSays(on)
    const efforts = recordSteps(on)
    await submit($, 'explica a diferença entre os dois planos')
    await step($)
    expect(asked).toHaveLength(1)
    expect(efforts).toEqual(['low'])
  })

  test('detecção automática: ganchos puxam o perfil Ideias, em Low, sem chamar o juiz', OPTIONS, async ($, on) => {
    engine(on)
    const asked = judgeSays(on)
    const efforts = recordSteps(on)
    await submit($, 'me dá 10 ganchos para um reels sobre rotina')
    await step($)
    expect(asked).toHaveLength(0)
    expect(efforts).toEqual(['low'])
    const r = await $.command.run({ ...COMANDO, args: 'regras' })
    expect(r.text).toContain('Perfil em uso: Ideias auto')
  })

  test('cinco ganchos para um reel usam Ideias e Sonnet Low sem consultar o juiz', OPTIONS, async ($, on) => {
    engine(on)
    const consultas = judgeSays(on)
    const enviados: { model: string; effort: unknown }[] = []
    on('turn.step', async function* (_$, e) {
      enviados.push({ model: e.model, effort: e.effort })
      return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
    })
    await submit($, 'me dá cinco ganchos para um reel')
    await step($)
    expect(consultas).toHaveLength(0)
    expect(enviados).toEqual([{ model: expect.stringContaining('sonnet'), effort: 'low' }])
    expect((await $.command.run({ ...COMANDO, args: 'regras' })).text).toContain('Perfil em uso: Ideias auto')
  })

  test('perfil Vídeo ausente sem o arquivo local: a escolha Vídeo vira Auto e o /esforco regras diz que falta', { options: { layout: 'minimal', perfil: 'video' } } as never, async ($, on) => {
    engine(on)
    on('fs.read', () => ({ value: '' }) as never)
    const asked = judgeSays(on)
    recordSteps(on)
    await submit($, 'renderiza o motion do corte')
    await step($)
    // Sem o arquivo, as palavras de vídeo não puxam nada: Geral, e o juiz decide.
    expect(asked).toHaveLength(1)
    const r = await $.command.run({ ...COMANDO, args: 'regras' })
    expect(r.text).toContain('perfil Vídeo ausente')
    expect(r.text).toContain('Perfil em uso: Geral auto')
  })

  test('com o arquivo local, o perfil Vídeo vale pela pasta e as regras dele decidem', OPTIONS, async ($, on) => {
    engine(on, { HOME: '/casa' })
    const local = { pedidos: [{ id: 'teste-local', quando: ['\\bzzz\\b'], esforco: 'high', modelo: 'opus', por: 'regra local' }], pastas: ['/proj'] }
    on('fs.read', (_$, e) => ({ value: String(e.path) === '/casa/.claude/ipm-esforco/perfil-video.json' ? JSON.stringify(local) : '' }) as never)
    on('session.root', () => ({ value: '/proj/sub' }) as never)
    const asked = judgeSays(on)
    const efforts = recordSteps(on)
    await submit($, 'faz o zzz agora')
    await step($)
    expect(asked).toHaveLength(0)
    expect(efforts).toEqual(['high'])
    const r = await $.command.run({ ...COMANDO, args: 'regras' })
    expect(r.text).toContain('Perfil em uso: Vídeo auto')
  })

  test('juiz só Claude: o Haiku julga sem consultar serviço externo mesmo com chave no ambiente', { options: { layout: 'minimal' } } as never, async ($, on) => {
    engine(on, { TYPESAFE_API_KEY: 'k' })
    const fetched: string[] = []
    on('http.fetch', (_$, e) => {
      fetched.push(String((e as { url?: string }).url))
      return { value: { status: 200, ok: true, headers: {}, text: '{}' } } as never
    })
    const modelos: string[] = []
    const asked = judgeSays(on, modelos)
    const efforts = recordSteps(on)
    await submit($, 'explica como funciona o cache do prompt')
    await step($)
    expect(fetched.filter(u => u.toLowerCase().includes('typesafe'))).toEqual([])
    expect(modelos).toEqual(['claude-haiku-5-5'])
    expect(efforts).toEqual(['low'])
    expect(asked).toHaveLength(1)
  })
})

describe('regressões do Auto', () => {
  for (const raiz of ['/comum', '/local/sub']) {
    test(`novo pedido volta à pasta ou a Geral em ${raiz}`, OPTIONS, async ($, on) => {
      engine(on, { HOME: '/casa' })
      on('session.root', () => ({ value: raiz }))
      on('fs.read', (_$, e) => ({ value: String(e.path).endsWith('perfil-video.json') ? '{"pastas":["/local"]}' : '' }))
      const chamadas = judgeSays(on)
      const perfil = async () => (await $.command.run({ ...COMANDO, args: 'regras' })).text
      await submit($, 'crie ganchos')
      expect(await perfil()).toContain('Perfil em uso: Ideias auto')
      await submit($, 'liste os arquivos desta pasta')
      expect(await perfil()).toContain(raiz === '/comum' ? 'Perfil em uso: Geral auto' : 'Perfil em uso: Vídeo auto')
      expect(chamadas).toHaveLength(1)
      expect(chamadas[0]).toContain('liste os arquivos desta pasta')
    })
  }

  test('pedido curto inicia trabalho, confirmação preserva esforço e nível explícito atualiza perfil', OPTIONS, async ($, on) => {
    engine(on)
    const chamadas = judgeSays(on)
    const esforcos = recordSteps(on)
    for (const texto of ['escreva um roteiro', 'crie ganchos', 'Explique DNS', 'sim', 'roteiro com max effort']) {
      await submit($, texto)
      await step($)
    }
    expect(esforcos).toEqual(['medium', 'low', 'low', 'low', 'max'])
    expect(chamadas).toHaveLength(1)
    expect(chamadas[0]).toContain('Explique DNS')
    const rodape = await $.ui.mount({ plugin: 'ipm-esforco', surface: 'desktop', component: 'SessionMode', props: { modes: [] } } as never)
    expect(JSON.stringify(await rodape.drawn())).toContain('Roteiro auto')
    await rodape.press({ key: 'auto' })
    await submit($, 'crie ganchos')
    expect(JSON.stringify(await rodape.drawn())).toContain('Ideias auto')
    expect(chamadas).toHaveLength(1)
    await rodape.unmount()
  })

  test('herança da pasta só vale para a confirmação inteira e fora de pergunta ou anexo', OPTIONS, async ($, on) => {
    const mensagens: { role: string; text: string }[] = []
    engine(on, {}, [], mensagens)
    on('session.root', () => ({ value: '/proj' }))
    on('fs.read', (_$, e) => ({ value: e.path.endsWith('regras-esforco.json') ? JSON.stringify({
      pedidos: [{ id: 'continuar', quando: ['pode seguir assim'], esforco: 'herda', por: 'continuar' }],
    }) : '' }))
    const chamadas = judgeSays(on)
    const esforcos = recordSteps(on)
    await submit($, 'escreva um roteiro')
    await step($)
    await submit($, 'Pode seguir assim')
    await step($)
    expect(esforcos).toEqual(['medium', 'medium'])
    expect(chamadas).toHaveLength(0)
    await submit($, 'Pode seguir assim e explique DNS')
    await $.prompt.submit({ text: 'Pode seguir assim', attachments: [{ type: 'image', mediaType: 'image/png' }], origin: { kind: 'composer' }, wait: false } as never)
    mensagens.push({ role: 'user', text: 'Avalie a proposta' }, { role: 'assistant', text: 'Qual proposta devo aplicar?' })
    await submit($, 'Pode seguir assim')
    expect(chamadas).toHaveLength(3)
  })

  test('regras ilegíveis não interrompem a regra da pasta nem o juiz', OPTIONS, async ($, on) => {
    engine(on, { HOME: '/casa' })
    on('session.root', () => ({ value: '/teste' }))
    on('fs.read', (_$, e) => ({ value: String(e.path).endsWith('perfil-video.json') ? '{"pedidos":[null]}' :
      JSON.stringify({ pedidos: [null, { id: 'estrutura', quando: ['estrutura'], esforco: 'high', por: 'da pasta' }],
        guardas: [{ id: 'invalida', ferramenta: 'Read', quando: '(', acao: 'avisar', msg: 'x' }] }) }))
    const chamadas = judgeSays(on)
    const esforcos = recordSteps(on)
    await submit($, 'confira a estrutura')
    await step($)
    await submit($, 'explique DNS')
    await step($)
    expect(esforcos).toEqual(['high', 'low'])
    expect(chamadas).toHaveLength(1)
    const { text } = await $.command.run({ ...COMANDO, args: 'regras' })
    expect(text).toContain('perfil Vídeo ausente')
    expect(text).toContain('Perfil Vídeo · pedidos[0]: esperado um objeto')
    expect(text).toContain('Pasta · guardas[0] (invalida): campo quando: expressão inválida "("')
    expect(text).toContain('0 guardas')
    expect(text).not.toContain('Nenhum problema')
  })

  for (const local of [false, true]) {
    test(`avisos de imagens dependem do perfil local ativo (${local})`, OPTIONS, async ($, on) => {
      const avisos: string[] = []
      engine(on, { HOME: '/casa' }, avisos)
      on('session.root', () => ({ value: '/local' }))
      on('fs.read', (_$, e) => ({ value: local && String(e.path).endsWith('perfil-video.json')
        ? JSON.stringify({ pastas: ['/local'], imagensPorAgente: 2, mensagemImagens: 'Orientação de teste.' })
        : '' }))
      const sessao = mock.session(on)
      on('tool.call', () => ({ result: 'ok', isError: false } as never))
      for (let i = 0; i < 11; i++) {
        await $.tool.call({ tool: 'Read', file_path: 'imagem.png' } as never)
        await $.tool.call({ tool: 'Read', file_path: 'imagem.png', agentId: 'a1' } as never)
      }
      expect(avisos.filter(v => v.includes('imagens'))).toHaveLength(local ? 6 : 0)
      const mensagens = sessao.appended().map(m => JSON.stringify(m.message))
      expect(mensagens).toHaveLength(local ? 1 : 0)
      if (local) expect(mensagens[0]).toContain('Orientação de teste.')
    })
  }
})
