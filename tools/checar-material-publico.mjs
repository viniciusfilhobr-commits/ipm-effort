// Confere o material que vai na distribuição: fontes, testes públicos, comandos, manifesto e README descrevem o
// comportamento do produto, sem histórico de trabalho, rodadas de revisão, decisões internas numeradas nem termos da
// operação de quem mantém o mod. Uso: `bun tools/checar-material-publico.mjs` (código 1 lista cada achado).
// O motor de testes do plugin não lê arquivos do disco, por isso a checagem fica aqui, ao lado dos testes.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const raiz = fileURLToPath(new URL('../', import.meta.url))
function arquivos(pasta) {
  return readdirSync(raiz + pasta, { withFileTypes: true }).flatMap(item => {
    const caminho = `${pasta}/${item.name}`
    if (caminho === 'tests/privado' || caminho === '.claude-plugin/types') return []
    return item.isDirectory() ? arquivos(caminho) : item.isFile() ? [caminho] : []
  })
}

const PUBLICO = [
  ...['hooks', 'tests', 'tools', 'commands', 'types', 'sounds', '.claude-plugin', 'chat-skill'].flatMap(arquivos),
  'README.md', 'SECURITY.md', 'LICENSE', 'tsconfig.json',
]

const HISTORICO = [
  ['rodada de revisão', /\bvolta\s+\d/i],
  ['correções de uma rodada', /Corre[cç][oõ]es da/i],
  ['decisão numerada', /\bQ\d+\s*:/],
  ['regra numerada da identidade', /\bregra\s+\d/i],
  ['token do design system interno', /--ipm-[a-z]/],
]

// O índice por inicial e comprimento evita calcular um hash para todo trecho possível.
const termos = [
  ['d', 4, 'd830325906c3d540ae219e6aba0f243d52cd708feea68355a3f63f76aff8da33', 'palavra'],
  ['c', 14, 'e32ce66aba880f6a9fe60e3be3f0f9859fe3edc729229de379bb73706fb40dcb', 'trecho'],
  ['g', 5, '2d6c1f3fa3c69d96c4b1ce5dbccaf4456ad87bf9462fa774763d1a6fc8fd6304', 'prefixo'],
  ['m', 8, '8317c6573f0864828aba3a90010db511735d5d5640dfa51e680a271ab2f2c12a', 'trecho'],
  ['m', 8, 'a9f5d74f7a3660f3dc4b47defe3671515b1d12f39d8e987edab2630ad9a08373', 'trecho'],
  ['r', 7, 'd585bbba3e6e3ac44671ea49761694edefb582c65a271909a2ddfdb7324ccac1', 'trecho'],
  ['p', 6, 'e9aae2ed37291eb25d3f1313259856a6f779a7a1e5e4f6d35717cddf944fec03', 'trecho'],
  ['t', 11, 'bac1d8463cfeffb5e18f22fa11de10810bd426a9632b9981484823585a10e5ad', 'trecho'],
  ['j', 3, '5e8c9902207afaeb7120430c585a445f21e92932081d64bc99f80e4925bcb002', 'palavra'],
  ['f', 16, '551ecdad80c248c6e3a0894ebf8f6884a6b6b969c472caa8e8231d0b940e1b0c', 'trecho'],
  ['r', 17, '010a8ba715e52014a3e3728a3a806aa92662321bc0d6e3b806caf167e4c61aaa', 'trecho'],
  ['c', 5, '57de4cf40144bdf7d00010f2f5557a7d642c2b9705309bfade167dd313e2ca93', 'trecho'],
  ['g', 5, '41418a61d982be103ecc30f2e00ca90bb4c4d1b2e107b9bca93f52ea0d10c6b3', 'trecho'],
]
const porInicial = new Map()
for (const [inicial, tamanho, hash, modo] of termos) {
  if (!porInicial.has(inicial)) porInicial.set(inicial, [])
  porInicial.get(inicial).push({ tamanho, hash, modo })
}

function contemTermo(linha) {
  // A referência completa ao modelo de benchmark é pública.
  const texto = linha.replace(/\bGPT[-]6\.2 Sol\b/g, '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  for (let i = 0; i < texto.length; i++) {
    const candidatos = porInicial.get(texto[i])
    if (!candidatos) continue
    for (const { tamanho, hash, modo } of candidatos) {
      const fim = i + tamanho
      if (fim > texto.length) continue
      if (modo !== 'trecho' && /\w/.test(texto[i - 1] ?? '')) continue
      if (modo === 'palavra' && /\w/.test(texto[fim] ?? '')) continue
      if (createHash('sha256').update(texto.slice(i, fim)).digest('hex') === hash) return true
    }
  }
  return false
}

const achados = []
for (const a of PUBLICO) {
  if (contemTermo(a)) achados.push(`${a}: nome de arquivo`)
  if (/\.(png|wav|zip)$/.test(a)) continue
  readFileSync(raiz + a, 'utf8').split('\n').forEach((linha, i) => {
    // Caminhos de SVG ("q6 -2 12 0") não são texto.
    const texto = linha.replace(/\bd="[^"]*"/g, '')
    if (contemTermo(linha)) achados.push(`${a}:${i + 1}: termo interno`)
    for (const [nome, re] of HISTORICO) if (re.test(texto)) achados.push(`${a}:${i + 1}: ${nome}`)
  })
}
if (achados.length) {
  console.log(achados.join('\n'))
  process.exit(1)
}
console.log(`material público limpo: ${PUBLICO.length} arquivos`)
