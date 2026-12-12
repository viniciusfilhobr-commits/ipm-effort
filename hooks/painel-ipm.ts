// Painel de configurações do IPM Effort.
//
// O painel do mod não roda React de web: cada desenho é um SVG que o app redesenha a cada mudança, e todo redesenho
// recomeça as animações. Por isso o movimento só entra no redesenho logo depois do clique (o chamador passa quantos ms
// se passaram desde ele, e `inPhase` mantém a fase se houver outro redesenho no meio) e termina no mesmo desenho do
// estado parado. Como `inPhase` troca todo `animation-delay`, a ordem (desliza, depois faísca) vai nas porcentagens de
// cada keyframe.
//
// Referências redesenhadas aqui (não copiadas, não instaladas):
// - React Bits, ClickSpark: oito faíscas curtas que saem do ponto clicado e somem (raio ~15 px, ~0,4 s, ease-out).
// - 21st.dev, "Sliding Tabs" (shadcnstore) e "Segmented Control": o fundo da opção escolhida desliza até ela.
// - 21st.dev, "Slider with ticks" (Origin UI): a régua de pontinhos com o trecho percorrido aceso.
// A animação usa a curva de entrada do tema e respeita prefers-reduced-motion.

/** Uma célula da faixa do app em px (`1ch` da fonte, medido no tools/render-band). */
export const CELULA_PX = 8.9
/** Largura de cada parada do trilho, em células: cabe "Medium" com folga. */
export const PONTO_CELULAS = 8
export const PONTO_W = Math.round(PONTO_CELULAS * CELULA_PX)
/** Duas linhas da faixa: os pontinhos em cima, os nomes (texto do app) embaixo. */
export const TRILHO_H = 40

/** Curva de entrada aplicada aos dois seletores. */
const EASE = 'cubic-bezier(.16,1,.3,1)'
/** A bolinha chega em DESLIZE_MS; as faíscas e o anel terminam em FAISCA_MS. */
export const DESLIZE_MS = 520
export const FAISCA_MS = 900

export const COR = {
  laranja: '#E8630C',
  claro: '#FF8A3D',
  trilho: '#34343a',
  apagado: '#5a5a62',
  fundo: '#1c1c1f',
  branco: '#ffffff',
} as const

const SEM_MOVIMENTO = '@media (prefers-reduced-motion: reduce){*{animation:none!important}}'
const n = (v: number) => +v.toFixed(2)

/** O trilho do esforço: `total` paradas (a 0 é o Auto), a `sel` acesa. Com `de` e `ms` (ms desde o clique), a bolinha
 * desliza da parada `de`, se estica um pouco no caminho e solta faíscas e um anel ao chegar. */
export function trilhoSvg(sel: number, total: number, de: number | null = null, ms: number | null = null): string {
  const W = PONTO_W * total
  const cx = (i: number) => n(PONTO_W * (i + 0.5))
  const cy = 10
  const anima = de !== null && ms !== null && de !== sel && de >= 0 && de < total && ms < FAISCA_MS
  // O trecho percorrido: do Low até o nível escolhido. No Auto, a régua inteira acende de leve (o Auto usa a faixa toda).
  const comp = (i: number) => (i >= 1 ? cx(i) - cx(1) : 0)
  const auto = sel === 0
  const progresso = auto
    ? `<line x1="${cx(1)}" y1="${cy}" x2="${cx(total - 1)}" y2="${cy}" stroke="${COR.laranja}" stroke-opacity=".38" stroke-width="2" stroke-linecap="round"${anima ? ' class="pa"' : ''}/>`
    : comp(sel) > 0
      ? `<line class="${anima ? 'pr' : ''}" x1="${cx(1)}" y1="${cy}" x2="${cx(sel)}" y2="${cy}" stroke="${COR.laranja}" stroke-width="2.4" stroke-linecap="round"/>`
      : ''
  const pontos = Array.from({ length: total }, (_, i) => {
    if (i === sel) return ''
    if (i === 0) return `<circle cx="${cx(0)}" cy="${cy}" r="3.4" fill="none" stroke="${COR.apagado}" stroke-width="1.4"/>`
    const aceso = !auto && i < sel
    // Os pontos acesos pelo clique acendem junto com a linha, na mesma curva.
    const novo = anima && aceso && (de! === 0 || i >= de!)
    return `<circle${novo ? ' class="pd"' : ''} cx="${cx(i)}" cy="${cy}" r="${aceso ? 3.6 : 3.2}" fill="${aceso ? COR.laranja : COR.apagado}"/>`
  }).join('')
  const bolinha =
    `<g class="${anima ? 'kb' : ''}">` +
    `<circle cx="${cx(sel)}" cy="${cy}" r="10" fill="${COR.laranja}" fill-opacity=".2"/>` +
    `<circle cx="${cx(sel)}" cy="${cy}" r="6.6" fill="${COR.laranja}"/>` +
    `<circle cx="${cx(sel)}" cy="${cy}" r="2.4" fill="${COR.branco}"/></g>`
  let efeitos = ''
  let css = ''
  if (anima) {
    const dx = n(cx(de!) - cx(sel))
    const k = comp(sel) > 0 ? n(comp(de!) / comp(sel)) : 0
    const faiscas = Array.from({ length: 8 }, (_, j) =>
      `<g transform="rotate(${j * 45 + 22.5} ${cx(sel)} ${cy})"><line class="sp" x1="${n(cx(sel) + 9)}" y1="${cy}" x2="${n(cx(sel) + 13)}" y2="${cy}" stroke="${j % 2 ? COR.branco : COR.claro}" stroke-width="1.6" stroke-linecap="round" opacity="0"/></g>`,
    ).join('')
    efeitos = `<circle class="rg" cx="${cx(sel)}" cy="${cy}" r="7" fill="none" stroke="${COR.claro}" stroke-width="1.4" opacity="0"/>${faiscas}`
    const tD = `${DESLIZE_MS / 1000}s ${EASE}`
    const tF = `${FAISCA_MS / 1000}s ease-out`
    css =
      `<style>` +
      `.kb{transform-box:fill-box;transform-origin:center;animation:kb ${tD}}` +
      // Um keyframe só: a bolinha anda na mesma curva da linha, esticada no início e redonda ao chegar.
      `@keyframes kb{from{transform:translateX(${dx}px) scale(1.16,.86)}}` +
      `.pd{animation:pd ${tD}}@keyframes pd{from{fill:${COR.apagado}}}` +
      `.pr{transform-box:view-box;transform-origin:${cx(1)}px ${cy}px;animation:pr ${tD}}@keyframes pr{from{transform:scaleX(${k})}}` +
      `.pa{animation:pa ${tD}}@keyframes pa{from{stroke-opacity:0}}` +
      `.sp{animation:sp ${tF}}@keyframes sp{0%,50%{opacity:0;transform:translateX(0)}58%{opacity:1}100%{opacity:0;transform:translateX(5px)}}` +
      `.rg{transform-box:fill-box;transform-origin:center;animation:rg ${tF}}@keyframes rg{0%,46%{opacity:0;transform:scale(1)}54%{opacity:.75}100%{opacity:0;transform:scale(1.9)}}` +
      SEM_MOVIMENTO +
      `</style>`
  }
  // A linha entre o Auto e o Low é tracejada: o Auto não é um nível, é quem escolhe o nível.
  const regua =
    `<line x1="${cx(0) + 6}" y1="${cy}" x2="${cx(1) - 6}" y2="${cy}" stroke="${COR.trilho}" stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"/>` +
    `<line x1="${cx(1)}" y1="${cy}" x2="${cx(total - 1)}" y2="${cy}" stroke="${COR.trilho}" stroke-width="2" stroke-linecap="round"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${TRILHO_H}" viewBox="0 0 ${W} ${TRILHO_H}">${css}${regua}${progresso}${pontos}${efeitos}${bolinha}</svg>`
}

// Perfil e Modelo usam segmentos de largura igual, com nomes centralizados no próprio SVG.
// O destaque usa o cobre do IPM: branco sobre `#E8630C` dá 3,4:1 (abaixo de 4,5:1); sobre `#C2500A`, 4,7:1.

/** Largura mínima de um segmento, em células da faixa. */
export const SEG_CELULAS = 11
/** Altura do seletor. O painel reserva `SEG_LINHAS` linhas (20 px cada) para ele. */
export const SEG_H = 28
export const SEG_LINHAS = 2
/** Largura média de um caractere em 13 px semibold, e a folga mínima de cada lado do nome. */
const SEG_LETRA_PX = 7.2
const SEG_FOLGA_PX = 12
/** Células de cada segmento: iguais, pelo nome mais longo do seletor, nunca menos que `SEG_CELULAS`. */
export function segCelulas(rotulos: readonly string[]): number {
  const maior = Math.max(0, ...rotulos.map(r => r.length))
  return Math.max(SEG_CELULAS, Math.ceil((maior * SEG_LETRA_PX + 2 * SEG_FOLGA_PX) / CELULA_PX))
}
const SEG_COR = { destaque: '#C2500A', texto: '#ffffff', apagado: '#8a8a93', divisoria: '#2f2f36', fundo: '#141416', borda: '#2f2f36' }
const SEG_FONTE = `-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif`
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** O brilho de chegada corre só pela borda de cima do destaque (y 3 a 6), acima dos nomes: o texto nunca fica sobre
 * ele, e o branco sobre o cobre segue em 4,7:1 em todo quadro. */
export const BRILHO_H = 3

/** O seletor segmentado: `rotulos` em segmentos iguais de `celulas` células, o `sel` em destaque. Com `de` e `ms`
 * (ms desde o clique), o destaque desliza do segmento `de` na curva v4 e um brilho cruza ele ao chegar. */
export function segmentosSvg(rotulos: readonly string[], sel: number, de: number | null = null, ms: number | null = null, celulas = segCelulas(rotulos)): string {
  const sw = n(celulas * CELULA_PX)
  const W = n(sw * rotulos.length)
  const kx = n(sel * sw + 3)
  const kw = n(sw - 6)
  const anima = de !== null && ms !== null && de !== sel && de >= 0 && de < rotulos.length && ms < FAISCA_MS
  let css = ''
  let brilho = ''
  // Ids por geometria: dois seletores no mesmo documento não trocam de recorte.
  const id = `${rotulos.length}-${de ?? 'x'}-${sel}`
  if (anima) {
    const dx = n((de! - sel) * sw)
    brilho =
      `<defs><linearGradient id="sb${id}" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
      `<clipPath id="sc${id}"><rect x="${kx}" y="3" width="${kw}" height="${SEG_H - 6}" rx="6"/></clipPath></defs>` +
      `<g clip-path="url(#sc${id})"><rect class="sh" x="${n(kx - 40)}" y="3" width="36" height="${BRILHO_H}" fill="url(#sb${id})" opacity="0"/></g>`
    css =
      `<style>` +
      `.kn{animation:kn ${DESLIZE_MS / 1000}s ${EASE}}@keyframes kn{from{transform:translateX(${dx}px)}}` +
      `.sh{animation:sh ${FAISCA_MS / 1000}s ease-out}@keyframes sh{0%,48%{opacity:0;transform:translateX(0)}56%{opacity:1}100%{opacity:0;transform:translateX(${n(kw + 44)}px)}}` +
      SEM_MOVIMENTO +
      `</style>`
  }
  // Divisória só entre duas opções apagadas: some dos dois lados do destaque.
  const divisorias = rotulos
    .map((_, i) => (i > 0 && i !== sel && i !== sel + 1 ? `<line x1="${n(i * sw)}" y1="7" x2="${n(i * sw)}" y2="${SEG_H - 7}" stroke="${SEG_COR.divisoria}"/>` : ''))
    .join('')
  // Os nomes em duas camadas: cinza sobre o fundo, embaixo do destaque, e branca recortada pelo próprio destaque, que
  // desliza junto com ele. Em todo quadro da troca cada letra fica branca sobre o cobre ou cinza sobre o fundo.
  const texto = (r: string, i: number, branco: boolean) =>
    `<text x="${n(i * sw + sw / 2)}" y="${SEG_H / 2}" text-anchor="middle" dy=".35em" font-family="${SEG_FONTE}" ` +
    `font-size="13"${branco ? ' data-keep="true"' : ''} font-weight="${branco ? 600 : 500}" fill="${branco ? SEG_COR.texto : SEG_COR.apagado}">${esc(r)}</text>`
  const cinzas = rotulos.map((r, i) => (anima || i !== sel ? texto(r, i, false) : '')).join('')
  const brancos = anima
    ? `<clipPath id="sk${id}"><rect class="kn" x="${kx}" y="3" width="${kw}" height="${SEG_H - 6}" rx="6"/></clipPath>` +
      `<g clip-path="url(#sk${id})">${rotulos.map((r, i) => texto(r, i, true)).join('')}</g>`
    : texto(rotulos[sel] ?? '', sel, true)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${SEG_H}" viewBox="0 0 ${W} ${SEG_H}">${css}` +
    `<rect x=".5" y=".5" width="${n(W - 1)}" height="${SEG_H - 1}" rx="8" fill="${SEG_COR.fundo}" stroke="${SEG_COR.borda}"/>` +
    divisorias + cinzas +
    `<rect data-keep="true" class="${anima ? 'kn' : ''}" x="${kx}" y="3" width="${kw}" height="${SEG_H - 6}" rx="6" fill="${SEG_COR.destaque}"/>` +
    `${brilho}${brancos}</svg>`
  )
}

// ---------- Fundo do painel: pontos e brilhos sobre o preto ----------
// Preto da v4, pontos a cada 22 px e dois brilhos laranja. São duas imagens sem animação, cada uma presa a um canto:
// o app corta a largura que sobra (`slice`) sem esticar o desenho. Só vai no tema escuro.

export const FUNDO_PRETO = '#050302'
/** Texto de apoio do painel sobre o fundo (pior caso medido acima de 4,5:1). */
export const FUNDO_APAGADO = '#CBC5BF'
export const FUNDO_TOPO_H = 900
export const FUNDO_BASE_H = 320

const brilhoElipse = (id: string, cx: number, cy: number, rx: number, ry: number, paradas: [number, string, number][]) =>
  `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${cx} ${cy}) scale(${rx} ${ry})">` +
  paradas.map(([o, cor, a]) => `<stop offset="${o}" stop-color="${cor}" stop-opacity="${a}"/>`).join('') +
  `</radialGradient>`

const camada = (h: number, ancora: string, defs: string, corpo: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="${h}" viewBox="0 0 1600 ${h}" preserveAspectRatio="${ancora} slice"><defs>${defs}</defs>${corpo}</svg>`

/** Os pontos e o brilho do alto à direita. */
export const fundoTopoSvg = () => camada(FUNDO_TOPO_H, 'xMaxYMin',
  brilhoElipse('ft', 1630, -50, 420, 315, [[0, '#C2560B', 1], [0.2, '#C2560B', 0.7], [0.45, '#8E3C07', 0.38], [0.72, '#8E3C07', 0]]) +
    `<pattern id="fp" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="11" cy="11" r="1.2" fill="#ffffff" fill-opacity=".07"/></pattern>`,
  `<rect width="1600" height="${FUNDO_TOPO_H}" fill="url(#ft)"/><rect width="1600" height="${FUNDO_TOPO_H}" fill="url(#fp)"/>`)

/** O brilho de baixo à esquerda. */
export const fundoBaseSvg = () => camada(FUNDO_BASE_H, 'xMinYMax',
  brilhoElipse('fb', -46, FUNDO_BASE_H + 50, 366, 284, [[0, '#EE7A35', 0.75], [0.18, '#E5620D', 0.56], [0.46, '#8E3C07', 0.3], [0.72, '#8E3C07', 0]]),
  `<rect width="1600" height="${FUNDO_BASE_H}" fill="url(#fb)"/>`)
