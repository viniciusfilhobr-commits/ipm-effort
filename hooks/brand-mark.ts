// A marca do ipm-esforco: o X do IPM, dois chevrons espelhados (">" à esquerda, "<" à direita) com as pontas no meio,
// no lugar da estrela de quatro pontas do effortless. Forma medida linha a linha no emblema do
// logo escuro do IPM (quadrado de lado 1): cada braço é um paralelogramo do canto até o
// meio; o de cima-esquerda vai de (0,0) (0.5,0.227) (0.5,0.477) (0,0.25), e os outros três são o espelho dele. Na logo,
// cada chevron dobra como fita: cima-esquerda e baixo-direita na face escura (#B84900), cima-direita e baixo-esquerda
// na clara (#F15726). Aqui o emblema ocupa 86 de 100, centrado.
//
// Mantém o contrato da marca antiga, de que o resto do mod depende: um `<g mask=` (o mod o troca para apagar ou
// inclinar a marca) e as três cores da família (#a79cf7 corpo, #cfc7ff a face clara, #7566d8 a escura), que o tema
// troca pelo laranja, a barra IPM por branco e o handoff por verde.

/** Os quatro braços do X num quadrado de lado `lado` com o canto em (x0, y0). */
function bracos(x0: number, y0: number, lado: number): string {
  const p = (u: number, v: number) => `${(x0 + u * lado).toFixed(2)} ${(y0 + v * lado).toFixed(2)}`
  const braco = (pts: Array<[number, number]>) => `M${pts.map(([u, v]) => p(u, v)).join(' L')} Z`
  return [
    braco([[0, 0], [0.5, 0.227], [0.5, 0.477], [0, 0.25]]),
    braco([[1, 0], [0.5, 0.227], [0.5, 0.477], [1, 0.25]]),
    braco([[0, 1], [0.5, 0.773], [0.5, 0.523], [0, 0.75]]),
    braco([[1, 1], [0.5, 0.773], [0.5, 0.523], [1, 0.75]]),
  ].join(' ')
}

export const X_IPM = bracos(7, 7, 86)
export const MARK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>' +
  `<mask id="kem"><path fill="#fff" d="${X_IPM}"/></mask>` +
  '<clipPath id="cemc"><rect x="50" y="0" width="50" height="50"/><rect x="0" y="50" width="50" height="50"/></clipPath>' +
  '<clipPath id="ceme"><rect x="0" y="0" width="50" height="50"/><rect x="50" y="50" width="50" height="50"/></clipPath>' +
  '</defs><g mask="url(#kem)">' +
  '<rect width="100" height="100" fill="#a79cf7"/>' +
  '<rect width="100" height="100" fill="#cfc7ff" clip-path="url(#cemc)"/>' +
  '<rect width="100" height="100" fill="#7566d8" clip-path="url(#ceme)"/>' +
  '</g></svg>'

/** Um X do IPM pequeno centrado em (x, y), de lado `lado`: a faísca da arte da barra no tema IPM. */
export function xPath(x: number, y: number, lado: number): string {
  return bracos(x - lado / 2, y - lado / 2, lado)
}
