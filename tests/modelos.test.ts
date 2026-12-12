import { describe, expect, test } from 'claude-code/testing'
import { armadilhaDe, classesDe, detectarTarefa, escolher, pedeRevisaoDeFatos, recomendar } from '../hooks/modelos'
import dados from '../hooks/modelos-dados'

describe('guia de modelos', () => {
  test('o arquivo traz 11 tarefas, 15 modelos e cada classe aponta para um modelo que existe', () => {
    expect(dados.tarefas).toHaveLength(11)
    expect(dados.modelos).toHaveLength(15)
    const ids = new Set(dados.modelos.map(m => m.id))
    for (const t of dados.tarefas) for (const c of Object.values(t.classes)) if (c) expect(ids.has(c.modelo)).toBe(true)
    for (const a of dados.armadilhas) for (const m of a.modelos) expect(ids.has(m)).toBe(true)
  })

  test('remotion e vinheta levam a vídeo; ffmpeg leva a automação no terminal', () => {
    expect(detectarTarefa('faz uma vinheta animada em Remotion').id).toBe('video')
    expect(detectarTarefa('roda esse pipeline de ffmpeg no terminal').id).toBe('terminal')
  })

  test('acento e caixa não atrapalham, e sem correspondência vale a tarefa geral', () => {
    expect(detectarTarefa('Animação do REEL').id).toBe('video')
    expect(detectarTarefa('oi, tudo bem?').id).toBe('geral')
  })

  test('começa pelo custo-benefício; sem ele, vai para o melhor', () => {
    expect(escolher(detectarTarefa('vinheta em remotion'))?.modelo.id).toBe('gpt-max')
    expect(escolher(detectarTarefa('escreve o roteiro'))?.modelo.id).toBe('opus-max')
  })

  test('com orçamento, pega a classe mais alta que caiba; sem nenhuma que caiba, nada', () => {
    const video = detectarTarefa('vinheta em remotion')
    expect(escolher(video, 7)?.modelo.id).toBe('opus-xhigh')
    expect(escolher(video, 2)?.modelo.id).toBe('gpt-max')
    expect(escolher(video, 0.5)).toBeUndefined()
  })

  test('classe repetida entra uma vez (PDF: custo-benefício e melhor são o mesmo modelo)', () => {
    expect(classesDe(detectarTarefa('lê esse pdf'))).toHaveLength(1)
  })

  test('armadilhas e aviso de fatos', () => {
    expect(armadilhaDe('sonnet-max', 'video')).toContain('1443')
    expect(armadilhaDe('sonnet-max', 'terminal')).toBeUndefined()
    expect(armadilhaDe('opus-high', 'video')).toContain('3 vezes')
    expect(pedeRevisaoDeFatos('opus-xhigh', 'conhecimento')).toBe(true)
    expect(pedeRevisaoDeFatos('opus-max', 'conhecimento')).toBe(false)
  })

  test('a linha do cartão diz a tarefa, as classes e que o GPT fica fora do Claude Code', () => {
    const linha = recomendar('vinheta em remotion')
    expect(linha).toContain('Tarefa: Vídeo feito em código')
    expect(linha).toContain('custo-benefício GPT-6.1 Sol (max) (fora do Claude Code) US$ 1,27')
    expect(linha).toContain('mediano Claude Opus 5.5 (xhigh) US$ 6,05')
    expect(linha).toContain('melhor Claude Opus 5.5 (max) US$ 10,04')
  })
})
