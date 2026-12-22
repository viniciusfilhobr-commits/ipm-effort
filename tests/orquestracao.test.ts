import { describe, expect, test } from 'claude-code/testing'
import { contraste } from '../hooks/barra-ipm'
import { namedEffort, seloCelulas, seloLargura, seloPilulaSvg } from '../hooks/register'
import { getTheme, isLight, setLight, setTheme, tint } from '../hooks/theme'
import {
  encerraProposta as encerraPropostaP, idDoPlano as idDoPlanoP, instrucaoOrquestracao as instrucaoOrquestracaoP,
  lerEstadoFase as lerEstadoFaseP, lerLinhaFase as lerLinhaFaseP,
} from '../hooks/orquestracao'
import {
  BRANCO,
  caminhoDaFase,
  COBRE,
  coresSelo,
  decidirProjeto,
  ehPedidoRapido,
  esforcoNaFase,
  estadoDaFase,
  faseDaSessao,
  idDoPlano,
  lerVinculo,
  semEnvelopeDoApp,
  semLinhaFase,
  seloDepoisDoPedido,
  unirProjetos,
  instrucaoOrquestracao,
  LARANJA,
  lerEstadoFase,
  lerLinhaFase,
  lerOrquestracaoLocal,
  linhaOrquestradora,
  linhasDeFase,
  pareceProjeto,
  projetosCitados,
  resumirFases,
  riscoDoPedido,
  rotuloFase,
  slugProjeto,
  TABELA_PAPEIS,
  validarOrquestracao,
} from '../hooks/orquestracao'

describe('orquestração · projeto ou pedido rápido', () => {
  for (const p of ['monta um site', 'cria um sistema', 'lote de 5 vídeos', 'quero construir um painel de vendas', 'faz uma landing page da campanha']) {
    test(`projeto: "${p}"`, () => {
      // As palavras sugerem projeto, mas só a marca do juiz faz a instrução entrar.
      expect(pareceProjeto(p)).toBe(true)
      expect(decidirProjeto(true, p)).toBe(true)
      expect(decidirProjeto(undefined, p)).toBe(false)
    })
  }
  for (const p of ['ajusta o título', 'qual o horário?', 'ok', 'roda os testes', 'explica o que é DNS']) {
    test(`não é projeto: "${p}"`, () => {
      expect(pareceProjeto(p)).toBe(false)
      expect(decidirProjeto(undefined, p)).toBe(false)
    })
  }
  test('o juiz decide, mas pedido rápido nunca vira projeto', () => {
    expect(decidirProjeto(true, 'monta um site')).toBe(true)
    for (const negativa of ['não', 'Não quero', 'não.']) expect(decidirProjeto(true, negativa)).toBe(false)
    expect(decidirProjeto(false, 'monta um site')).toBe(false)
    expect(decidirProjeto(true, 'ajusta o título')).toBe(false)
    expect(decidirProjeto(true, 'qual o horário?')).toBe(false)
    expect(decidirProjeto(true, 'migra o blog inteiro pra outro servidor')).toBe(true)
  })
  test('pergunta curta é rápida; pergunta que pede construção não', () => {
    expect(ehPedidoRapido('qual o horário?')).toBe(true)
    expect(ehPedidoRapido('consegue montar um site da loja com carrinho?')).toBe(false)
  })
})

describe('orquestração · instrução e tabela', () => {
  test('a tabela pública é a genérica da especificação', () => {
    expect(TABELA_PAPEIS.map(p => `${p.modelo}/${p.esforco}`)).toEqual(['haiku/low', 'sonnet/medium', 'opus/medium', 'opus/high'])
  })
  test('a instrução pede plano, títulos, tabela, ok e a linha da fase', () => {
    const t = instrucaoOrquestracao()
    expect(t).toContain('`<Área> · <Projeto>`')
    expect(t).toContain('[fase: <Área> · <Projeto> · <modelo> · <esforço>]')
    expect(t).toContain('Espere o ok')
    expect(t).toContain('Execução: Sonnet · Medium')
    expect(t).toContain('Fable nunca entra sem aviso')
    expect(t).not.toContain('Orientações locais')
  })
  test('o campo local troca a tabela e acrescenta orientações', () => {
    const local = lerOrquestracaoLocal({ papeis: [{ papel: 'Mecânico', modelo: 'haiku', esforco: 'low' }], regras: ['Teto de uso antes de abrir fases.'] })
    const t = instrucaoOrquestracao(local)
    expect(t).toContain('- Mecânico: Haiku · Low')
    expect(t).not.toContain('Execução: Sonnet')
    expect(t).toContain('Orientações locais:\n- Teto de uso antes de abrir fases.')
    expect(t).toContain('Fable nunca entra sem aviso')
  })
  test('o campo local descarta o que está errado e acusa no validar', () => {
    const bruto = { papeis: [{ papel: 'ok', modelo: 'sonnet', esforco: 'high' }, { papel: 'x', modelo: 'gpt', esforco: 'high' }, 'lixo'], regras: ['boa', 3, ''] }
    expect(lerOrquestracaoLocal(bruto)).toEqual({ papeis: [{ papel: 'ok', modelo: 'sonnet', esforco: 'high' }], regras: ['boa'] })
    const erros = validarOrquestracao(bruto)
    expect(erros).toHaveLength(4)
    expect(erros[0]).toContain('orquestracao.papeis[1]')
    expect(validarOrquestracao(undefined)).toEqual([])
    expect(validarOrquestracao('x')).toHaveLength(1)
    expect(lerOrquestracaoLocal({ papeis: [], regras: [] })).toBeUndefined()
    expect(lerOrquestracaoLocal(null)).toBeUndefined()
  })
})

describe('orquestração · linha da fase', () => {
  test('o envelope que o app põe na frente do brief (Background … Task:) não esconde a linha da fase', () => {
    const brief = 'Background (from the session that started this one):\nContexto do projeto.\n\nTask:\n[fase: Teste · Loja · Haiku · Low]\n\nconfere os links'
    expect(lerLinhaFase(brief)).toEqual({ area: 'Teste', projeto: 'Loja', modelo: 'haiku', esforco: 'low' })
    expect(faseDaSessao([{ role: 'user', text: brief }])?.projeto).toBe('Loja')
    expect(semLinhaFase(brief).trim()).toBe('confere os links')
    // Só o envelope do app sai: a linha da fase continua tendo de abrir o brief, e texto qualquer antes dela não passa.
    expect(lerLinhaFase('Background (from the session that started this one):\nx\n\nTask:\nfaz isso\n[fase: A · B · Haiku · Low]')).toBeUndefined()
    expect(lerLinhaFase('oi\nTask:\n[fase: A · B · Haiku · Low]')).toBeUndefined()
    const comLembrete = '<system-reminder>\nLinked sessions now: a, b.\n</system-reminder>\n\n' + brief
    expect(lerLinhaFase(comLembrete)).toEqual({ area: 'Teste', projeto: 'Loja', modelo: 'haiku', esforco: 'low' })
    expect(semLinhaFase(comLembrete).trim()).toBe('confere os links')
    // Lembrete sem fechamento não usa o fechamento do lembrete seguinte para sumir.
    const B = 'Background (from the session that started this one):'
    expect(lerLinhaFase(`<system-reminder>\ntexto\n<system-reminder>x</system-reminder>\n${B}\ncontexto\nTask:\n[fase: Teste · Loja · Haiku · Low]\ncorpo`)).toBeUndefined()
    // Duas linhas Task: (um exemplo no contexto) deixam ambíguo onde começa o pedido: sem fase.
    expect(lerLinhaFase(`${B}\nExemplo:\nTask:\n[fase: Teste · Loja · Haiku · Low]\n\nTask:\nresuma o exemplo`)).toBeUndefined()
    // Lembrete sem envelope depois não muda nada: a linha da fase solta, sem o Task:, não vale.
    expect(lerLinhaFase('<system-reminder>x</system-reminder>\n[fase: A · B · Haiku · Low]')).toBeUndefined()
    expect(semEnvelopeDoApp('Background (from the session that started this one):\nsem tarefa')).toBe('Background (from the session that started this one):\nsem tarefa')
  })
  test('lê a linha com modelo e esforço em qualquer grafia', () => {
    expect(lerLinhaFase('[fase: Design · Site da loja · Sonnet · Medium]\nfaça o layout')).toEqual({ area: 'Design', projeto: 'Site da loja', modelo: 'sonnet', esforco: 'medium' })
    expect(lerLinhaFase('[Fase: Revisão | Loja | opus 5.5 | alto]')).toEqual({ area: 'Revisão', projeto: 'Loja', modelo: 'opus', esforco: 'high' })
    expect(lerLinhaFase('[fase: Design · Loja · GPT · Medium]')).toBeUndefined()
    expect(lerLinhaFase('[fase: Design · Loja · Sonnet]')).toBeUndefined()
    expect(lerLinhaFase('sem linha')).toBeUndefined()
  })
  test('a fase vem só da primeira mensagem da pessoa', () => {
    const m = [{ role: 'user', text: '[fase: Teste · Loja · Haiku · Low]\nconfere os links' }, { role: 'assistant', text: 'ok' }]
    expect(faseDaSessao(m)?.area).toBe('Teste')
    expect(faseDaSessao([{ role: 'user', text: 'oi' }, { role: 'user', text: '[fase: A · B · Haiku · Low]' }])).toBeUndefined()
  })
  test('o rótulo do rodapé', () => {
    expect(rotuloFase({ area: 'Design', projeto: 'Loja', modelo: 'sonnet', esforco: 'medium' })).toBe('Fase: Design · Sonnet · Medium')
  })
})

describe('orquestração · risco sobe o nível da fase', () => {
  const fase = { area: 'Design', projeto: 'Loja', modelo: 'sonnet', esforco: 'medium' } as const
  test('sem risco, o nível é o da fase mesmo que o juiz diga outro', () => {
    expect(esforcoNaFase(fase, 'ajusta o espaçamento do topo', 'max').esforco).toBe('medium')
    expect(esforcoNaFase(fase, 'faz o rodapé').esforco).toBe('medium')
  })
  test('com risco, o juiz só sobe', () => {
    expect(esforcoNaFase(fase, 'publica a página no ar', 'high')).toEqual({ esforco: 'high', por: 'fase Design, risco de publicação' })
    expect(esforcoNaFase(fase, 'revisa o contrato', 'low').esforco).toBe('medium')
  })
  test('os três riscos', () => {
    expect(riscoDoPedido('confere o preço do plano')).toBe('dinheiro')
    expect(riscoDoPedido('custa R$ 40?')).toBe('dinheiro')
    expect(riscoDoPedido('faz o deploy')).toBe('publicacao')
    expect(riscoDoPedido('revisão final do texto')).toBe('revisao')
    expect(riscoDoPedido('muda a cor do botão')).toBeUndefined()
  })
})

describe('orquestração · estado das fases', () => {
  test('caminho seguro por projeto e sessão', () => {
    expect(slugProjeto('Site da Loja · Natal!')).toBe('site-da-loja-natal')
    expect(slugProjeto('***')).toBe('projeto')
    expect(caminhoDaFase('/casa', 'Site da Loja', '/raiz', '../abc/123')).toBe(`/casa/.claude/ipm-esforco/fases/site-da-loja-${idDoPlano('Site da Loja', '/raiz')}/abc123.json`)
  })
  test('grava e lê o estado', () => {
    const e = estadoDaFase({ area: 'Design', projeto: 'Loja', modelo: 'sonnet', esforco: 'medium' }, 'rodando', Date.UTC(2026, 11, 11), '/raiz')
    expect(lerEstadoFase(JSON.stringify(e))).toEqual(e)
    expect(e.data).toBe('2026-12-11T00:00:00.000Z')
    expect(lerEstadoFase('{"area":"a"}')).toBeUndefined()
    expect(lerEstadoFase('quebrado')).toBeUndefined()
    expect(lerEstadoFase(JSON.stringify({ ...e, estado: 'outro' }))).toBeUndefined()
  })
  test('a linha da orquestradora conta', () => {
    const base = { area: 'a', projeto: 'p', modelo: 'haiku', esforco: 'low', data: '', plano: 'x' } as const
    const r = resumirFases([{ ...base, estado: 'rodando' }, { ...base, estado: 'fechada' }, { ...base, estado: 'fechada' }, { ...base, estado: 'parada' }])
    expect(linhaOrquestradora(r)).toBe('IPM Effort · 4 fases · 1 rodando · 2 fechadas')
    expect(linhaOrquestradora({ total: 1, rodando: 0, fechadas: 1 })).toBe('IPM Effort · 1 fase · 0 rodando · 1 fechada')
    expect(linhaOrquestradora({ total: 0, rodando: 0, fechadas: 0 })).toBeUndefined()
  })
  test('os projetos citados no plano, sem repetir', () => {
    const m = [
      { role: 'user', text: 'monta um site' },
      { role: 'assistant', text: '[fase: Design · Site da Loja · Sonnet · Medium]\n[fase: Revisão · site da loja · Sonnet · High]\n[fase: Outro · Blog · Haiku · Low]' },
    ]
    expect(projetosCitados(m)).toEqual(['Site da Loja', 'Blog'])
  })
})

describe('orquestração · cores do selo', () => {
  test('texto e fundo com contraste de pelo menos 4,5:1, nos dois casos', () => {
    for (const sobreCobre of [true, false]) {
      const c = coresSelo(sobreCobre)
      expect(contraste(c.texto, c.fundo)).toBeGreaterThanOrEqual(4.5)
      expect([COBRE, BRANCO]).toContain(c.fundo)
    }
  })
  test('branco sobre o laranja não passa: por isso o selo usa o cobre', () => {
    expect(contraste(BRANCO, LARANJA)).toBeLessThan(4.5)
    expect(contraste(BRANCO, COBRE)).toBeGreaterThanOrEqual(4.5)
  })
})

// ---------- Plano, fase e contagem: funções puras ----------

describe('orquestração · plano, fase e contagem', () => {
  test('pergunta informativa nunca vira plano; pedido curto de construção vira', () => {
    for (const p of ['como criar um site?', 'como criar um site', 'o que é um app?', 'qual a melhor plataforma para uma loja?']) {
      expect(decidirProjeto(undefined, p)).toBe(false)
      expect(decidirProjeto(true, p)).toBe(false)
    }
    expect(decidirProjeto(true, 'crie um app')).toBe(true)
    // Sem a marca do juiz, nada entra: nem construção, nem "em fases" num pedido de explicação.
    for (const p of ['crie um app', 'quero construir um painel de vendas', 'explique o processo em fases', 'crie um lote de 12 vídeos']) {
      expect(decidirProjeto(undefined, p)).toBe(false)
      expect(decidirProjeto(false, p)).toBe(false)
    }
    expect(decidirProjeto(true, 'pode criar um site pra loja?')).toBe(true)
  })

  test('brief com quebra de linha do Windows: o cabeçalho vira fase e sai do corpo', () => {
    const brief = '[fase: Design · Loja · Sonnet · Medium]\r\nmonte a página inicial\r\ncom o menu'
    expect(lerLinhaFase(brief)).toEqual({ area: 'Design', projeto: 'Loja', modelo: 'sonnet', esforco: 'medium' })
    expect(semLinhaFase(brief)).toBe('monte a página inicial\ncom o menu')
    expect(linhasDeFase('plano:\r\n- [fase: Design · Loja · Sonnet · Medium]\r\n')).toHaveLength(1)
  })

  test('só o cabeçalho da primeira linha vira fase; exemplo citado e campo partido não', () => {
    expect(lerLinhaFase('me explica isso: [fase: A · B · Opus · High] como funciona?')).toBeUndefined()
    expect(faseDaSessao([{ role: 'user', text: 'Exemplo de brief:\n[fase: A · B · Opus · High]' }])).toBeUndefined()
    expect(lerLinhaFase('[fase: A\n· B · Opus · High]')).toBeUndefined()
    expect(lerLinhaFase('[fase: A · B · Opusculo · High]')).toBeUndefined()
    expect(lerLinhaFase('[fase: A · B · Sonnet e Opus · High]')).toBeUndefined()
    expect(lerLinhaFase('[fase: A · B · Opus 5.5 · High]')?.modelo).toBe('opus')
    expect(lerLinhaFase('\n  [fase: A · B · claude-opus-5-6 · Extra high]  \ncorpo')).toEqual({ area: 'A', projeto: 'B', modelo: 'opus', esforco: 'xhigh' })
    expect(projetosCitados([{ role: 'user', text: '[fase: A · Blog · Opus · High]' }])).toEqual([])
  })

  test('o cabeçalho sai do pedido: nível e risco se leem só no corpo', () => {
    expect(semLinhaFase('[fase: Revisão · Loja · Opus · XHigh]\nfaça o layout')).toBe('faça o layout')
    expect(riscoDoPedido(semLinhaFase('[fase: Revisão · Loja · Opus · XHigh]\nfaça o layout'))).toBeUndefined()
    expect(semLinhaFase('sem cabeçalho')).toBe('sem cabeçalho')
    // O cabeçalho de um brief Opus/XHigh não aciona o atalho do nível por nome; o corpo, sim.
    expect(namedEffort('[fase: Design · Loja · Opus · XHigh]\nfaça o layout')).toBe('xhigh')
    expect(namedEffort(semLinhaFase('[fase: Design · Loja · Opus · XHigh]\nfaça o layout'))).toBeUndefined()
    expect(namedEffort(semLinhaFase('[fase: Design · Loja · Opus · High]\nmax effort nisso'))).toBe('max')
    const f = { area: 'Design', projeto: 'Loja', modelo: 'opus', esforco: 'high' } as const
    expect(rotuloFase(f, { modelo: 'opus', esforco: 'medium', motivo: 'economia' })).toBe('Fase: Design · Opus · High · agora Opus · Medium (economia)')
    expect(rotuloFase(f, { modelo: 'opus', esforco: 'high', motivo: 'x' })).toBe('Fase: Design · Opus · High')
  })

  test('planos diferentes nunca dividem pasta nem contagem', () => {
    expect(idDoPlano('Loja A/B', '/r')).not.toBe(idDoPlano('Loja A B', '/r'))
    expect(idDoPlano('Loja', '/r1')).not.toBe(idDoPlano('Loja', '/r2'))
    expect(idDoPlano('Site da Loja', '/r')).toBe(idDoPlano('site  da loja', '/r'))
    expect(caminhoDaFase('/c', 'Loja A/B', '/r', 's')).not.toBe(caminhoDaFase('/c', 'Loja A B', '/r', 's'))
    const e = estadoDaFase({ area: 'D', projeto: 'Loja A/B', modelo: 'haiku', esforco: 'low' }, 'rodando', 0, '/r')
    expect(lerEstadoFase(JSON.stringify(e), { projeto: 'Loja A/B', plano: idDoPlano('Loja A/B', '/r') })).toEqual(e)
    expect(lerEstadoFase(JSON.stringify(e), { projeto: 'Loja A B', plano: idDoPlano('Loja A B', '/r') })).toBeUndefined()
    expect(unirProjetos(['Site da Loja'], ['site da loja', 'Blog'])).toEqual(['Site da Loja', 'Blog'])
  })

  test('o selo fica até a pessoa encerrar a proposta', () => {
    expect(seloDepoisDoPedido(false, true, 'monta um site')).toBe(true)
    expect(seloDepoisDoPedido(true, false, 'ok')).toBe(true)
    expect(seloDepoisDoPedido(true, false, 'quais fases dá pra juntar?')).toBe(true)
    expect(seloDepoisDoPedido(true, false, 'cancela o plano')).toBe(false)
    expect(seloDepoisDoPedido(true, false, 'não quero fases, faz aqui')).toBe(true)
    expect(seloDepoisDoPedido(false, false, 'ok')).toBe(false)
  })

  test('estado com campo vazio ou data inválida não conta; contagem incompleta aparece', () => {
    const e = estadoDaFase({ area: 'D', projeto: 'P', modelo: 'haiku', esforco: 'low' }, 'rodando', 0, '/r')
    expect(lerEstadoFase(JSON.stringify({ ...e, area: ' ' }))).toBeUndefined()
    expect(lerEstadoFase(JSON.stringify({ ...e, data: 'ontem' }))).toBeUndefined()
    expect(lerEstadoFase(JSON.stringify({ ...e, plano: undefined }))).toBeUndefined()
    expect(linhaOrquestradora({ total: 2, rodando: 1, fechadas: 0, incompleta: true })).toBe('IPM Effort · 2 fases · 1 rodando · 0 fechadas · contagem incompleta')
    expect(linhaOrquestradora({ total: 0, rodando: 0, fechadas: 0, incompleta: true })).toBe('IPM Effort · contagem de fases incompleta')
  })

  test('o vínculo da sessão guarda a fase ou os projetos, e descarta o resto', () => {
    expect(lerVinculo(JSON.stringify({ fase: { area: 'D', projeto: 'P', modelo: 'sonnet', esforco: 'medium' } }))?.fase?.area).toBe('D')
    expect(lerVinculo(JSON.stringify({ projetos: ['Loja', 'loja', '', 3] }))).toEqual({ planos: [{ projeto: 'Loja' }] })
    expect(lerVinculo(JSON.stringify({ planos: [{ projeto: 'Loja', proposta: 'aaaa11' }, { projeto: 'Loja' }], pendente: 'bbbb22' })))
      .toEqual({ planos: [{ projeto: 'Loja', proposta: 'aaaa11' }, { projeto: 'Loja' }], pendente: 'bbbb22' })
    expect(lerVinculo(JSON.stringify({ pendente: 'NÃO VALE' }))).toBeUndefined()
    expect(lerVinculo(JSON.stringify({ fase: { area: 'D', projeto: 'P', modelo: 'gpt', esforco: 'medium' } }))).toBeUndefined()
    expect(lerVinculo('quebrado')).toBeUndefined()
  })
})

describe('orquestração · id da proposta e registros antigos', () => {
  test('o cabeçalho traz o id da proposta, e o mesmo nome com propostas diferentes é outro plano', () => {
    expect(lerLinhaFaseP('[fase: Design · Loja · Sonnet · Medium · plano aaaa11]\nfaça')).toEqual({ area: 'Design', projeto: 'Loja', modelo: 'sonnet', esforco: 'medium', proposta: 'aaaa11' })
    expect(lerLinhaFaseP('[fase: Design · Loja · Sonnet · Medium]')).toEqual({ area: 'Design', projeto: 'Loja', modelo: 'sonnet', esforco: 'medium' })
    expect(idDoPlanoP('Loja', '/proj', 'aaaa11')).not.toBe(idDoPlanoP('Loja', '/proj', 'bbbb22'))
    expect(idDoPlanoP('Loja', '/proj')).not.toBe(idDoPlanoP('Loja', '/proj', 'aaaa11'))
    expect(instrucaoOrquestracaoP(undefined, 'aaaa11')).toContain("[fase: <Área> · <Projeto> · <modelo> · <esforço> · plano 'aaaa11']")
  })

  const casosDeCancelamento = [
    ['cancela', true],
    ['cancele o plano', true],
    ['quero que você cancele o plano', true],
    ['cancele todas as fases do plano', true],
    ['desista das fases', true],
    ['esquece a proposta', true],
    ['não cancele o plano', false],
    ['não abra a proposta em outra janela, quero continuar por aqui', false],
    ['cancele o envio do relatório e mantenha o plano', false],
    ['cancele o plano de estudos da Ana e me dê um resumo', false],
    ['o que acontece se eu cancelar o plano?', false],
    ['não', false],
    ['não quero', false],
    ['não quero essas fases', true],
    ['Desisto', true],
    ['Cancele a proposta', true],
    ['Cancela!', true],
    ['quero que você cancele todas as fases', true],
    ['quero que você cancele todas as fases do plano', false],
    ['quero que você não cancele o plano', false],
    ['quero que você cancele', false],
    ['não quero cancelar o plano', false],
    ['como cancelo o plano?', false],
    ['explique como cancelar o plano', false],
    ['nao desista das fases, só espera', false],
    ['não, cancela tudo', false],
    ['Quero que você cancele o envio do plano', false],
    ['Esqueça o relatório sobre as fases', false],
    ['Desista do envio da proposta', false],
    ['Pode esquecer esse plano', false],
    ['cancele o plano de estudos', false],
    ['cancele o plano?', false],
    ['cancele o plano e continue', false],
    ['cancele o plano mas espere', false],
    ['cancele o plano, espere', false],
  ] as const

  for (const [pedido, cancela] of casosDeCancelamento) {
    test(`${cancela ? 'cancela' : 'preserva'} a proposta: "${pedido}"`, () => {
      expect(encerraPropostaP(pedido)).toBe(cancela)
      expect(seloDepoisDoPedido(true, false, pedido)).toBe(!cancela)
      if (cancela) expect(decidirProjeto(true, pedido)).toBe(false)
    })
  }

  test('o registro de estado exige o identificador do plano', () => {
    const registro = estadoDaFase({ area: 'Design', projeto: 'Loja', modelo: 'sonnet', esforco: 'medium' }, 'fechada', 0, '/proj')
    expect(lerEstadoFaseP(JSON.stringify({ ...registro, plano: '' }))).toBeUndefined()
  })
})

describe('orquestração · a pílula do selo', () => {
  test('a largura segue o rótulo e para no teto; o desenho é uma pílula inteira na cor do fundo', () => {
    expect(seloCelulas('Projeto em fases')).toBe(16)
    expect(seloCelulas('x'.repeat(200))).toBe(38)
    const svg = seloPilulaSvg(16, '#FFFFFF')
    expect(svg).toContain(`width="${seloLargura(16)}" height="19"`)
    expect(svg).toContain('rx="9.5" fill="#FFFFFF"')
  })

  test('na aparência clara do tema IPM a pílula branca continua branca; a cobre segue o tema', () => {
    const antes = { tema: getTheme(), claro: isLight() }
    try {
      setTheme('ipm')
      setLight(true)
      expect(tint(seloPilulaSvg(16, '#FFFFFF'))).toContain('fill="#FFFFFF"')
      expect(seloPilulaSvg(16, '#C2500A')).not.toContain('data-keep')
    } finally {
      setTheme(antes.tema)
      setLight(antes.claro)
    }
  })
})
