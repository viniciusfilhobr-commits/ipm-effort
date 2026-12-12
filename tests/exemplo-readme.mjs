import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { instrucaoOrquestracao, lerLinhaFase, linhasDeFase } from '../hooks/orquestracao.ts'

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
const exemplo = readme.match(/\[fase:[^\]\n]+\]/i)?.[0]
const fase = lerLinhaFase(exemplo ?? '')
assert.ok(fase?.proposta, 'O exemplo do README precisa abrir uma fase com o ID da proposta')
const linha = instrucaoOrquestracao(undefined, fase.proposta)
  .match(/\[fase:[^\]\n]+\]/i)[0]
  .replace('<Área>', fase.area).replace('<Projeto>', fase.projeto)
  .replace('<modelo>', fase.modelo).replace('<esforço>', fase.esforco)
assert.match(exemplo, / · plano '[a-z0-9]+'\]$/)
assert.deepEqual(linhasDeFase(linha), [fase])
console.log('Exemplo do README reconhecido no brief e no plano')
