import { describe, expect, test } from 'claude-code/testing'
import { consentiuFable, decidirPedido, fableDecisao, mesclar, validar } from '../hooks/regras'
import {
  decidirPerfil,
  escolhasDisponiveis,
  lerEscolhaPerfil,
  lerPerfilLocal,
  pastaCasa,
  perfilPelasPalavras,
  REGRAS_GERAL,
  REGRAS_IDEIAS,
  REGRAS_ROTEIRO,
  regrasDoPerfil,
  rotuloBarra,
} from '../hooks/perfis'
import { perfilCelulas } from '../hooks/register'

// Um perfil local de teste, com dados neutros (o de verdade fica só na máquina de quem usa).
const LOCAL = lerPerfilLocal(JSON.stringify({ pedidos: [{ id: 'local', quando: ['\\bzzz\\b'], esforco: 'high', por: 'x' }], pastas: ['/proj', '~/trabalho'] }))!

describe('perfis · detecção automática pelas palavras', () => {
  const casos = [
    ['escreve um roteiro sobre sono', 'roteiro'],
    ['adapta esse script pro reels', 'roteiro'],
    ['monta um carrossel de 7 lâminas', 'roteiro'],
    ['me dá 10 ganchos', 'ideias'],
    ['quero hooks pra semana', 'ideias'],
    ['pauta da semana que vem', 'ideias'],
    ['ideias de conteúdo para dezembro', 'ideias'],
    ['monta o calendário editorial', 'ideias'],
    ['três títulos pra esse post', 'ideias'],
    ['Crie um script Python', undefined],
    ['Audite os hooks do Git', undefined],
    ['crie um hook do WordPress', undefined],
    ['Crie uma função Python que extraia títulos de HTML', undefined],
    ['gere um scraper que colete títulos de notícias', undefined],
    ['crie um serviço que gere títulos', undefined],
    ['crie títulos sobre como criar um bot', 'ideias'],
    ['Crie um bot que extraia títulos', undefined],
    ['crie títulos sobre API', 'ideias'],
    ['crie uns títulos sobre a API nova', 'ideias'],
    ['crie um hook', undefined],
    ['crie ganchos para um reel sobre Python', 'ideias'],
    ['crie hooks para um reel sobre Python', 'ideias'],
    ['crie títulos para um post sobre Python', 'ideias'],
    ['crie ganchos para um reel sobre roteiros de Python', 'ideias'],
    ['crie um hook pre-push', undefined],
    ['liste hooks da API', undefined],
    ['crie um hook useEffect', undefined],
    ['crie um hook em Vue', undefined],
    ['crie um script Python para processar o vídeo', undefined],
    ['crie um gancho de código', undefined],
    ['corte de custos', undefined],
    ['explica como funciona o cache', undefined],
  ] as const
  for (const [texto, esperado] of casos) test(`${texto} → ${esperado ?? 'nenhum'}`, () => expect(perfilPelasPalavras(texto, false)).toBe(esperado))

  test('Ideias manual: o objeto do verbo decide, e o assunto depois dele não', () => {
    const r = mesclar(REGRAS_IDEIAS, {})
    expect(decidirPedido(r, 'crie títulos sobre API')).toMatchObject({ regra: 'ideias-gerar', esforco: 'low' })
    expect(decidirPedido(r, 'crie títulos sobre como criar um bot')).toMatchObject({ regra: 'ideias-gerar', esforco: 'low' })
    expect(decidirPedido(r, 'crie um serviço que gere títulos')).toBeUndefined()
    expect(decidirPedido(r, 'Crie um bot que extraia títulos')).toBeUndefined()
    expect(decidirPedido(r, 'crie um app que sugira legendas')).toBeUndefined()
  })

  test('palavras de vídeo só puxam Vídeo com o arquivo local', () => {
    expect(perfilPelasPalavras('edita o vídeo da semana', false)).toBeUndefined()
    for (const texto of ['faça a edição do vídeo', 'editar o vídeo', 'corte do clipe', 'ajuste o take após o corte']) {
      expect(perfilPelasPalavras(texto, true)).toBe('video')
      expect(perfilPelasPalavras(texto, false)).toBeUndefined()
    }
    expect(perfilPelasPalavras('corte de custos', true)).toBeUndefined()
    expect(perfilPelasPalavras('edita o vídeo da semana', true)).toBe('video')
    expect(perfilPelasPalavras('renderiza a prévia', true)).toBe('video')
    expect(perfilPelasPalavras('ajusta o motion', true)).toBe('video')
  })

  test('mais palavras ganham; empate segue Roteiro, Ideias, Vídeo', () => {
    expect(perfilPelasPalavras('roteiro com gancho e título', true)).toBe('ideias')
    expect(perfilPelasPalavras('roteiro com gancho', true)).toBe('roteiro')
  })
})

describe('perfis · decidirPerfil', () => {
  const base = { pedido: '', raiz: '', home: '/casa' }

  test('Auto: palavras primeiro, depois a pasta, depois Geral', () => {
    expect(decidirPerfil({ ...base, escolha: 'auto', pedido: 'escreve o roteiro' })).toEqual({ perfil: 'roteiro', auto: true, por: 'palavras' })
    expect(decidirPerfil({ ...base, escolha: 'auto', pedido: 'ok, segue' })).toEqual({ perfil: 'geral', auto: true, por: 'padrao' })
    expect(decidirPerfil({ ...base, escolha: 'auto', raiz: '/proj/a', local: LOCAL })).toEqual({ perfil: 'video', auto: true, por: 'pasta' })
    expect(decidirPerfil({ ...base, escolha: 'auto', raiz: '/casa/trabalho', local: LOCAL }).perfil).toBe('video')
    expect(decidirPerfil({ ...base, escolha: 'auto', raiz: '/outra' , local: LOCAL })).toEqual({ perfil: 'geral', auto: true, por: 'padrao' })
  })

  test('troca manual: a escolha vale e não é "auto"', () => {
    expect(decidirPerfil({ ...base, escolha: 'ideias', pedido: 'escreve o roteiro' })).toEqual({ perfil: 'ideias', auto: false, por: 'manual' })
    expect(decidirPerfil({ ...base, escolha: 'video', local: LOCAL })).toEqual({ perfil: 'video', auto: false, por: 'manual' })
  })

  test('perfil Vídeo ausente sem o arquivo local: nem manual, nem pasta, nem sessão', () => {
    expect(decidirPerfil({ ...base, escolha: 'video' }).perfil).toBe('geral')
    expect(decidirPerfil({ ...base, escolha: 'auto', raiz: '/proj' }).perfil).toBe('geral')
    expect(escolhasDisponiveis(false)).toEqual(['auto', 'roteiro', 'ideias', 'geral'])
    expect(escolhasDisponiveis(true)).toEqual(['auto', 'video', 'roteiro', 'ideias', 'geral'])
  })

  test('arquivo local quebrado ou vazio conta como ausente', () => {
    expect(lerPerfilLocal(undefined)).toBeUndefined()
    expect(lerPerfilLocal('')).toBeUndefined()
    expect(lerPerfilLocal('{ quebrado')).toBeUndefined()
    expect(lerPerfilLocal('[]')).toBeUndefined()
  })

  test('campo opcional orquestracao: validado e descartado quando errado', () => {
    const so = lerPerfilLocal(JSON.stringify({ orquestracao: { papeis: [{ papel: 'Mecânico', modelo: 'haiku', esforco: 'low' }], regras: ['Uma orientação.'] } }))
    expect(so?.orquestracao).toEqual({ papeis: [{ papel: 'Mecânico', modelo: 'haiku', esforco: 'low' }], regras: ['Uma orientação.'] })
    expect(lerPerfilLocal(JSON.stringify({ orquestracao: { papeis: [{ papel: 'x', modelo: 'gpt', esforco: 'low' }] } }))).toBeUndefined()
    expect(LOCAL.orquestracao).toBeUndefined()
  })

  test('pasta: começo do caminho, sem caixa nem acento, ~ é a pasta do usuário', () => {
    expect(pastaCasa('/Proj/Sub', ['/proj'])).toBe(true)
    expect(pastaCasa('/projeto', ['/proj'])).toBe(false)
    expect(pastaCasa('/casa/Produções', ['~/producoes'], '/casa')).toBe(true)
    expect(pastaCasa('', ['/proj'])).toBe(false)
  })

  test('config e rótulos', () => {
    expect(lerEscolhaPerfil(' ideias ')).toBe('ideias')
    expect(lerEscolhaPerfil('x')).toBe('auto')
    expect(rotuloBarra({ perfil: 'roteiro', auto: true, por: 'palavras' })).toBe('Roteiro auto')
    expect(rotuloBarra({ perfil: 'geral', auto: false, por: 'manual' })).toBe('Geral')
    expect(perfilCelulas(['auto', 'roteiro'])).toEqual([11, 11])
  })
})

describe('perfis · regras do mod', () => {
  test('os três perfis públicos avisam antes do Fable; barrar só vem do arquivo local', () => {
    for (const perfil of ['roteiro', 'ideias', 'geral'] as const) {
      const r = mesclar(regrasDoPerfil(perfil), {})
      expect(r.fableEmAgente).toBe('avisar')
      expect(fableDecisao(r, 'fable', 'explique DNS')).toBe('perguntar')
      expect(fableDecisao(r, 'sonnet', 'explique DNS')).toBe('segue')
      expect(fableDecisao(r, 'fable', 'pode usar o Fable')).toBe('segue')
    }
    const local = mesclar(regrasDoPerfil('geral'), { fableEmAgente: 'barrar' })
    expect(fableDecisao(local, 'fable', 'explique o Fable')).toBe('barrar')
    expect(fableDecisao(local, 'fable', 'libero o Fable nessa tarefa')).toBe('segue')
  })

  test('o ok do Fable é afirmativo: citar o modelo ou negar não autoriza', () => {
    for (const sim of ['pode usar o Fable', 'libero o fable', 'Fable liberado', 'ok, usa o Fable', 'autorizo o Fable', 'use o Fable para a revisão']) expect(consentiuFable(sim)).toBe(true)
    for (const nao of ['explique o Fable', 'o que é o Fable?', 'não use o Fable', 'sem Fable, por favor', 'nunca usa o Fable', 'compare Opus e Fable']) expect(consentiuFable(nao)).toBe(false)
  })

  test('as tabelas passam no validar', () => {
    for (const r of [REGRAS_ROTEIRO, REGRAS_IDEIAS, REGRAS_GERAL]) expect(validar(mesclar(r, {}))).toEqual([])
  })

  test('Roteiro: revisão final em High, brainstorm em Low, escrever em Medium, no Sonnet', () => {
    const r = mesclar(regrasDoPerfil('roteiro'), {})
    expect(decidirPedido(r, 'pode revisar o roteiro final?')).toMatchObject({ esforco: 'high' })
    expect(decidirPedido(r, 'Crie um script Python')).toBeUndefined()
    expect(decidirPedido(r, 'crie um script para reels')).toMatchObject({ esforco: 'medium' })
    expect(decidirPedido(r, 'faz a revisão final do roteiro')).toMatchObject({ esforco: 'high', modelo: 'sonnet' })
    expect(decidirPedido(r, 'brainstorm de temas pra semana')).toMatchObject({ esforco: 'low', modelo: 'sonnet' })
    expect(decidirPedido(r, 'escreve um roteiro de 30 s')).toMatchObject({ esforco: 'medium', modelo: 'sonnet' })
  })

  test('Ideias: mecânico no Haiku, gerar ideias em Low no Sonnet', () => {
    const r = mesclar(regrasDoPerfil('ideias'), {})
    expect(decidirPedido(r, 'lista os temas desta planilha')).toMatchObject({ esforco: 'low', modelo: 'haiku' })
    expect(decidirPedido(r, 'crie um hook do WordPress')).toBeUndefined()
    expect(decidirPedido(r, 'Crie uma função Python que extraia títulos de HTML')).toBeUndefined()
    expect(decidirPedido(r, 'crie uma regex que ache as legendas')).toBeUndefined()
    for (const entrega of ['ganchos para um reel', 'hooks para um reel', 'títulos', 'pautas']) {
      expect(decidirPedido(r, `crie ${entrega} sobre Python`)).toMatchObject({ esforco: 'low', modelo: 'sonnet' })
    }
    expect(decidirPedido(r, 'me dá 5 ganchos')).toMatchObject({ esforco: 'low', modelo: 'sonnet' })
  })

  test('sem regra pega-tudo: um pedido que não casa vai para o juiz', () => {
    for (const p of ['roteiro', 'ideias', 'geral'] as const) {
      expect(decidirPedido(mesclar(regrasDoPerfil(p), {}), 'explica a diferença entre os dois planos')).toBeUndefined()
    }
  })

  test('o perfil Vídeo usa as regras do arquivo local; a pasta vem antes', () => {
    const r = mesclar(regrasDoPerfil('video', LOCAL), { pedidos: [{ id: 'pasta', quando: ['zzz'], esforco: 'low', por: 'p' }] })
    expect(decidirPedido(r, 'faz o zzz')?.regra).toBe('pasta')
    expect(decidirPedido(mesclar(regrasDoPerfil('video', LOCAL), {}), 'faz o zzz')?.regra).toBe('local')
  })
})

test('valida o conteúdo de cada coleção e conserva itens íntegros', () => {
  const valido = { id: 'escrever', quando: ['escreva'], esforco: 'medium', por: 'regra válida' }
  const local = lerPerfilLocal(JSON.stringify({
    pedidos: [null, 'item', { ...valido, id: 3 }, { ...valido, quando: [null] }, { ...valido, modelo: 'x' }, valido],
    papeis: [{ id: 'p', tipos: [null], modelo: 'opus', esforco: 'medium', por: 'x' }],
    guardas: [{ id: 'g', ferramenta: 'Read', quando: '(', acao: 'barrar', msg: 'x' }],
    briefs: [{ id: 'b', papeis: ['p'], repete: { padrao: 42, minimo: 1 }, acao: 'avisar', msg: 'x' }],
  }))
  expect(local?.regras.pedidos).toEqual([valido])
  expect(local?.regras.papeis).toEqual([])
  expect(local?.regras.guardas).toEqual([])
  expect(local?.regras.briefs).toEqual([])
  expect(lerPerfilLocal('{"pedidos":[null]}')).toBeUndefined()
  expect(lerPerfilLocal(JSON.stringify({ pedidos: [{ ...valido, quando: [] }] }))).toBeUndefined()
})
