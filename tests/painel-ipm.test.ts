import { describe, expect, test } from 'claude-code/testing'
import { isLight, setLight, tint } from '../hooks/theme'
import { contraste } from '../hooks/barra-ipm'
import { BRILHO_H, CELULA_PX, DESLIZE_MS, FAISCA_MS, fundoBaseSvg, fundoTopoSvg, PONTO_W, SEG_CELULAS, segCelulas, segmentosSvg, trilhoSvg } from '../hooks/painel-ipm'

describe('painel IPM · pontinhos e pílula segmentada', () => {
  test('parado: o trilho não anima nem tem faíscas, e acende do Low até o nível', () => {
    const svg = trilhoSvg(3, 6)
    expect(svg).not.toContain('<style>')
    expect(svg).not.toContain('class="sp"')
    // High (3) aceso: a linha laranja vai do Low ao High.
    expect(svg).toContain(`x1="${+(PONTO_W * 1.5).toFixed(2)}" y1="10" x2="${+(PONTO_W * 3.5).toFixed(2)}"`)
    expect(svg).toContain('stroke="#E8630C"')
  })

  test('logo após o clique: a bolinha sai da parada antiga na curva da v4, e solta 8 faíscas e um anel', () => {
    const svg = trilhoSvg(4, 6, 1, 0)
    expect(svg).toContain('cubic-bezier(.16,1,.3,1)')
    expect(svg).toContain(`translateX(${+(PONTO_W * -3).toFixed(2)}px)`)
    expect(svg.match(/class="sp"/g)).toHaveLength(8)
    expect(svg).toContain('class="rg"')
    expect(svg).toContain('prefers-reduced-motion')
  })

  test('a animação acaba em FAISCA_MS e volta ao desenho parado', () => {
    expect(FAISCA_MS).toBeGreaterThan(DESLIZE_MS)
    expect(trilhoSvg(4, 6, 1, FAISCA_MS)).toBe(trilhoSvg(4, 6))
    expect(trilhoSvg(4, 6, 4, 0)).toBe(trilhoSvg(4, 6))
  })

  test('Auto: a régua inteira acende de leve e o Auto fica separado por tracejado', () => {
    const svg = trilhoSvg(0, 6)
    expect(svg).toContain('stroke-opacity=".38"')
    expect(svg).toContain('stroke-dasharray="2 4"')
  })
})

describe('painel IPM · seletor segmentado', () => {
  const PERFIS = ['Auto', 'Vídeo', 'Roteiro', 'Ideias', 'Geral']

  test('segmentos iguais, pelo nome mais longo, com mínimo', () => {
    expect(segCelulas(PERFIS)).toBe(SEG_CELULAS)
    for (const longo of ['Ideia de conteúdo', 'Mais barato quando der']) {
      expect(segCelulas(['Auto', longo]) * CELULA_PX).toBeGreaterThan(longo.length * 7.2 + 20)
    }
    const W = +(+(SEG_CELULAS * CELULA_PX).toFixed(2) * PERFIS.length).toFixed(2)
    expect(segmentosSvg(PERFIS, 0)).toContain(`width="${W}"`)
  })

  test('cada nome no centro do seu segmento, e o cobre só sob o escolhido', () => {
    const sw = +(SEG_CELULAS * CELULA_PX).toFixed(2)
    const svg = segmentosSvg(PERFIS, 2)
    PERFIS.forEach((r, i) => {
      expect(svg).toContain(`<text x="${+(i * sw + sw / 2).toFixed(2)}"`)
      expect(svg).toContain(`>${r}</text>`)
    })
    expect(svg.match(/fill="#C2500A"/g)).toHaveLength(1)
    expect(svg).toContain(`x="${+(2 * sw + 3).toFixed(2)}" y="3"`)
    expect(svg).not.toContain('<style>')
  })

  test('tema claro e escuro preservam cobre e branco só no segmento ativo', () => {
    const anterior = isLight()
    try {
      for (const claro of [false, true]) {
        setLight(claro)
        const svg = tint(segmentosSvg(PERFIS, 2, 0, 0))
        expect(svg).toMatch(/<rect [^>]*fill="#C2500A"/)
        expect(svg).toMatch(/<text [^>]*fill="#ffffff">Roteiro</)
        expect(svg).toContain(`fill="${tint('#8a8a93')}">Geral</text>`)
      }
    } finally {
      setLight(anterior)
    }
  })

  test('na troca, cada nome fica branco sobre o cobre ou cinza sobre o fundo, nos dois temas', () => {
    const anterior = isLight()
    try {
      for (const claro of [false, true]) {
        setLight(claro)
        const svg = tint(segmentosSvg(PERFIS, 2, 0, 0))
        // Os brancos vão num grupo recortado pelo destaque, e o recorte desliza junto (a mesma animação `kn`).
        expect(svg).toMatch(/<clipPath id="sk5-0-2"><rect class="kn" /)
        const grupo = svg.slice(svg.indexOf('<g clip-path="url(#sk5-0-2)">'))
        PERFIS.forEach(r => expect(grupo).toContain(`fill="#ffffff">${r}</text>`))
        // Os cinzas ficam antes do destaque: o cobre cobre o que passa por baixo dele.
        const cobre = svg.search(/<rect [^>]*fill="#C2500A"/)
        PERFIS.forEach(r => expect(svg.indexOf(`fill="${tint('#8a8a93')}">${r}</text>`)).toBeLessThan(cobre))
        // Os dois pares que aparecem em qualquer quadro passam de 4,5:1.
        expect(contraste('#ffffff', '#C2500A')).toBeGreaterThanOrEqual(4.5)
        expect(contraste(tint('#8a8a93'), tint('#141416'))).toBeGreaterThanOrEqual(4.5)
      }
    } finally {
      setLight(anterior)
    }
  })

  test('o brilho da troca corre acima dos nomes, sem passar sob o texto', () => {
    const svg = segmentosSvg(PERFIS, 2, 0, 0)
    const m = svg.match(/<rect class="sh" [^>]*y="([\d.]+)"[^>]*height="([\d.]+)"/)
    expect(m).not.toBeNull()
    const fundoDoBrilho = Number(m![1]) + Number(m![2])
    expect(Number(m![2])).toBe(BRILHO_H)
    // Topo das letras: linha de base (meio + 0,35em) menos a ascendente (0,8em) do corpo 13.
    const t = svg.match(/<text [^>]*y="([\d.]+)"[^>]*dy="\.35em"[^>]*font-size="(\d+)"/)
    expect(t).not.toBeNull()
    const corpo = Number(t![2])
    const topoDoTexto = Number(t![1]) + 0.35 * corpo - 0.8 * corpo
    expect(fundoDoBrilho).toBeLessThanOrEqual(topoDoTexto - 2)
    // Sobre o cobre, o nome branco nunca recebe o brilho: segue o par medido em repouso.
    expect(contraste('#ffffff', '#C2500A')).toBeGreaterThanOrEqual(4.5)
  })

  test('escapa &, < e >', () => {
    const svg = segmentosSvg(['A & B', '<x>'], 0)
    expect(svg).toContain('>A &amp; B</text>')
    expect(svg).toContain('>&lt;x&gt;</text>')
  })

  test('no clique o destaque sai do segmento antigo; depois volta ao desenho parado', () => {
    const sw = +(SEG_CELULAS * CELULA_PX).toFixed(2)
    const svg = segmentosSvg(PERFIS, 3, 1, 0)
    expect(svg).toContain(`translateX(${+(-2 * sw).toFixed(2)}px)`)
    expect(svg).toContain('cubic-bezier(.16,1,.3,1)')
    expect(svg).toContain('class="sh"')
    expect(svg).toContain('prefers-reduced-motion')
    expect(segmentosSvg(PERFIS, 3, 1, FAISCA_MS)).toBe(segmentosSvg(PERFIS, 3))
    expect(segmentosSvg(PERFIS, 3, 3, 0)).toBe(segmentosSvg(PERFIS, 3))
    expect(FAISCA_MS).toBeGreaterThan(DESLIZE_MS)
  })
})

describe('painel IPM · fundo de pontos e célula do app', () => {
  test('a célula é a medida no app', () => {
    expect(CELULA_PX).toBe(8.9)
    expect(PONTO_W).toBe(71)
  })

  test('duas camadas sem animação, cada uma presa ao seu canto', () => {
    expect(fundoTopoSvg()).toContain('preserveAspectRatio="xMaxYMin slice"')
    expect(fundoTopoSvg()).toContain('patternUnits="userSpaceOnUse"')
    expect(fundoBaseSvg()).toContain('preserveAspectRatio="xMinYMax slice"')
    expect(fundoTopoSvg() + fundoBaseSvg()).not.toContain('<style>')
  })
})
