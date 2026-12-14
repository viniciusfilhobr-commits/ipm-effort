// A barra de todo dia (o painel de esforço) no tema IPM, com fundo no laranja forte da marca: o laranja, o cobre, a
// faixa de chamada (cobre à esquerda, laranja à direita) e o texto branco sobre laranja. Tudo aqui é desenho puro, sem o
// runtime do Claude Code, para a simulação em provas/simulacao usar o mesmo código que a barra usa.

import { xPath } from './brand-mark'

export type BarraIpm = {
  /** O nome da variante, como aparece na simulação. */
  nome: string
  /** O fundo da barra. */
  fundo: string
  /** A cor a que a arte leva o lado direito da barra. */
  luz: string
  /** Quanto a arte acende: multiplica a opacidade das paradas do degradê da marca (1 = como na marca). */
  forca: number
  /** O brilho redondo do lado direito. */
  brilho: string
  borda: string
  /** O texto principal: branco sobre o laranja e o cobre. */
  texto: string
  /** O texto secundário: o modelo, o motivo e o Auto desligado. */
  apagado: string
  /** A caixa sob o anel e o cache quando o mouse passa, e o trilho da chave desligada. */
  hover: string
  /** A cor em que o nível novo pisca antes de voltar ao branco. */
  flash: string
  /** Barra lisa: sem a arte da marca e sem os brilhos de borda. */
  semArte?: boolean
}

/** A: o laranja da marca chapado, com um brilho claro à direita. */
export const LARANJA: BarraIpm = {
  nome: 'A · Laranja IPM chapado',
  fundo: '#e8630c',
  luz: '#ff8a3d',
  forca: 0.6,
  brilho: '#ffd9b5',
  borda: '#ff9a4f',
  texto: '#ffffff',
  apagado: '#fff1e6',
  hover: '#c2500a',
  flash: '#3a1503',
}

/** B: a faixa de chamada: cobre na maior parte, acendendo até o laranja da marca à direita. */
export const FAIXA: BarraIpm = {
  nome: 'B · Faixa de chamada IPM (cobre → laranja)',
  fundo: '#c2500a',
  luz: '#e8630c',
  forca: 2.1,
  brilho: '#ff9a4f',
  borda: '#e8630c',
  texto: '#ffffff',
  apagado: '#ffe0be',
  hover: '#8e3c07',
  flash: '#3a1503',
}

/** C: o cobre chapado, sem arte nem brilho. O texto secundário também é branco (4,7:1 sobre o cobre) e se separa do
 * principal só pelo peso. */
export const CHAPADO: BarraIpm = {
  nome: 'C · Cobre chapado',
  fundo: '#c2500a',
  luz: '#c2500a',
  forca: 0,
  brilho: '#c2500a',
  borda: '#c2500a',
  texto: '#ffffff',
  apagado: '#ffffff',
  hover: '#9e4008',
  flash: '#3a1503',
  semArte: true,
}

export const BARRAS = { laranja: LARANJA, faixa: FAIXA, chapado: CHAPADO } as const
export type BarraNome = keyof typeof BARRAS
/** A variante em uso: 'chapado'. A 'laranja' e a 'faixa' ficam só para comparação. */
export const BARRA_IPM: BarraNome = 'chapado'

/** A arte da marca (o BRAND_SVG do mod) com a luz no laranja do IPM: as paradas violetas do degradê viram `luz`, mais
 * ou menos fortes, e o brilho vira `brilho`. As faíscas em estrela viram X pequenos do IPM (dois chevrons espelhados), no
 * mesmo lugar e com o mesmo piscar. Os riscos, o grão e as faíscas continuam brancos. */
export function arteBarra(brandSvg: string, b: BarraIpm): string {
  return brandSvg
    .replace(/(<path class="sp" style="transform-origin:([\d.]+)px ([\d.]+)px;[^"]*") d="[^"]*"/g,
      (_m, abre: string, x: string, y: string) => `${abre} d="${xPath(Number(x), Number(y), 4.4)}"`)
    .replace(/stop-color="#(?:7c6cf0|8f7ff0|b3a6ff)" stop-opacity="([0-9.]+)"/g,
      (_m, v: string) => `stop-color="${b.luz}" stop-opacity="${Math.min(1, Number(v) * b.forca).toFixed(3)}"`)
    .replace(/stop-color="#(?:c9bdff|9a86ff)"/g, `stop-color="${b.brilho}"`)
}

/** A marca em branco, com a parte de baixo num pêssego claro, para ler sobre o laranja. */
export const marcaBranca = (markSvg: string): string =>
  markSvg.replace(/#a79cf7/g, '#ffffff').replace(/#cfc7ff/g, '#ffffff').replace(/#7566d8/g, '#ffe0be')

/** As cores da chave Auto: o trilho e a borda, ligada e desligada, e a bola nos dois estados. */
export type ChaveCores = { trilho: string; borda: string; trilhoOff: string; bordaOff: string; bola: string; bolaOff: string }

/** A chave Auto sobre o laranja: ligada, um trilho branco com a bola na cor do fundo; desligada, um trilho mais escuro
 * com a bola em pêssego. */
export const chaveBarra = (b: BarraIpm): ChaveCores => ({
  trilho: b.texto, borda: b.texto, trilhoOff: b.hover, bordaOff: b.hover, bola: b.fundo, bolaOff: b.apagado,
})

/** O brilho de borda (o Auto ligando, o juiz decidindo) em branco: o laranja do tema sumiria sobre o fundo laranja. */
export const BRILHO_BARRA: readonly [string, string] = ['#ffffff', '#ffe0be']

/** Os três pontos de "decidindo" em branco. */
export const pontosBrancos = (svg: string): string => svg.replace(/fill="[^"]*"/g, 'fill="#ffffff"')

const luminancia = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16)
  const f = (v: number) => (v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255)
}
/** O contraste WCAG entre duas cores (1 a 21). */
export function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
