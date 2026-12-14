import { describe, expect, test } from 'claude-code/testing'
import { arteBarra, BARRA_IPM, BARRAS, BRILHO_BARRA, chaveBarra, CHAPADO, contraste, FAIXA, LARANJA, marcaBranca, pontosBrancos } from '../hooks/barra-ipm'
import { MARK_SVG, X_IPM, xPath } from '../hooks/brand-mark'

// O degradê da arte da marca, como está no BRAND_SVG do mod: as paradas violetas e o brilho.
const ARTE = '<defs><linearGradient id="bg" x1="0" x2="1"><stop offset=".43" stop-color="#7c6cf0" stop-opacity="0"/>' +
  '<stop offset=".62" stop-color="#7c6cf0" stop-opacity=".16"/><stop offset=".85" stop-color="#8f7ff0" stop-opacity=".34"/>' +
  '<stop offset="1" stop-color="#b3a6ff" stop-opacity=".48"/></linearGradient><radialGradient id="glow">' +
  '<stop offset="0" stop-color="#c9bdff" stop-opacity=".28"/><stop offset="1" stop-color="#9a86ff" stop-opacity="0"/>' +
  '</radialGradient></defs><rect fill="#fff" fill-opacity=".07"/>'
const VIOLETAS = /#(7c6cf0|8f7ff0|b3a6ff|c9bdff|9a86ff|a79cf7|cfc7ff|7566d8)/i

describe('barra do tema IPM', () => {
  test('a variante em uso existe e as duas usam as cores da identidade v4', () => {
    expect(BARRAS[BARRA_IPM]).toBeDefined()
    expect(LARANJA.fundo).toBe('#e8630c')
    expect(FAIXA.fundo).toBe('#c2500a')
    expect(FAIXA.luz).toBe('#e8630c')
    for (const b of [LARANJA, FAIXA]) expect(b.texto).toBe('#ffffff')
  })

  test('a barra em uso é o cobre chapado: lisa, sem borda à vista, e todo texto passa 4,5:1', () => {
    expect(BARRAS[BARRA_IPM]).toBe(CHAPADO)
    expect(CHAPADO.semArte).toBe(true)
    expect(CHAPADO.borda).toBe(CHAPADO.fundo)
    for (const cor of [CHAPADO.texto, CHAPADO.apagado]) expect(contraste(cor, CHAPADO.fundo)).toBeGreaterThan(4.5)
    // O selo é branco com o texto na cor do fundo.
    expect(contraste(CHAPADO.fundo, '#ffffff')).toBeGreaterThan(4.5)
  })

  test('a arte leva o degradê para o laranja e não sobra violeta', () => {
    for (const b of [LARANJA, FAIXA]) {
      const arte = arteBarra(ARTE, b)
      expect(arte).not.toMatch(VIOLETAS)
      expect(arte).toContain(`stop-color="${b.luz}"`)
      expect(arte).toContain(`stop-color="${b.brilho}"`)
      // O grão e os riscos continuam brancos.
      expect(arte).toContain('fill="#fff" fill-opacity=".07"')
    }
  })

  test('a força da arte multiplica a opacidade e para em 1', () => {
    const faixa = arteBarra(ARTE, FAIXA)
    expect(faixa).toContain('stop-opacity="1.000"')
    expect(faixa).toContain('stop-opacity="0.000"')
    const laranja = arteBarra(ARTE, LARANJA)
    expect(laranja).toContain(`stop-opacity="${(0.48 * LARANJA.forca).toFixed(3)}"`)
  })

  test('as faíscas em estrela viram o X do IPM no mesmo lugar, com o mesmo piscar', () => {
    const estrela = '<path class="sp" style="transform-origin:168px 8px;animation-duration:4.2s;animation-delay:0.3s" d="M168 6.4 L168.34 7.66 L169.6 8 Z"/>'
    const arte = arteBarra(estrela, FAIXA)
    expect(arte).toContain('style="transform-origin:168px 8px;animation-duration:4.2s;animation-delay:0.3s"')
    expect(arte).not.toContain('M168 6.4')
    expect(arte).toContain(`d="${xPath(168, 8, 4.4)}"`)
  })

  test('a marca é o X do IPM (dois chevrons espelhados), não a estrela', () => {
    expect(MARK_SVG).toContain(`d="${X_IPM}"`)
    // Quatro braços: ">" à esquerda e "<" à direita, com as pontas no meio, como na logo.
    expect(X_IPM.match(/M/g)).toHaveLength(4)
    expect(X_IPM.startsWith('M7.00 7.00 L50.00 26.52 L50.00 48.02 L7.00 28.50 Z')).toBe(true)
    // O mod apaga e inclina a marca trocando este pedaço; e o tema a recolore pelas três cores da família.
    expect(MARK_SVG).toContain('<g mask=')
    for (const cor of ['#a79cf7', '#cfc7ff', '#7566d8']) expect(MARK_SVG).toContain(cor)
  })

  test('a marca fica branca, sem violeta', () => {
    const marca = marcaBranca(MARK_SVG)
    expect(marca).not.toMatch(VIOLETAS)
    expect(marca).toContain('fill="#ffffff"')
  })

  test('a chave Auto: ligada é trilho branco com a bola na cor do fundo; desligada, trilho escuro e bola pêssego', () => {
    const c = chaveBarra(FAIXA)
    expect(c.trilho).toBe('#ffffff')
    expect(c.bola).toBe(FAIXA.fundo)
    expect(c.trilhoOff).toBe(FAIXA.hover)
    expect(c.bolaOff).toBe(FAIXA.apagado)
  })

  test('os brilhos e os pontos de "decidindo" ficam brancos', () => {
    expect(BRILHO_BARRA[0]).toBe('#ffffff')
    expect(pontosBrancos('<circle fill="#e9640c"/><circle fill="#ff8a3d"/>')).toBe('<circle fill="#ffffff"/><circle fill="#ffffff"/>')
  })

  test('contraste medido: branco sobre o cobre passa 4,5:1; sobre o laranja da marca fica perto de 3,4:1', () => {
    expect(contraste('#ffffff', '#000000')).toBeGreaterThan(20.9)
    expect(contraste('#ffffff', FAIXA.fundo)).toBeGreaterThan(4.5)
    expect(contraste('#ffffff', LARANJA.fundo)).toBeGreaterThan(3.3)
    expect(contraste('#ffffff', LARANJA.fundo)).toBeLessThan(3.5)
    // O texto secundário lê sobre o fundo da própria variante.
    expect(contraste(FAIXA.apagado, FAIXA.fundo)).toBeGreaterThan(3.5)
  })
})
