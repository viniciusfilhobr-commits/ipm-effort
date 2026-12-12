#!/usr/bin/env bash
# Testa o IPM Effort numa cópia da árvore de trabalho. O comando `claude plugin test .` roda todos os arquivos
# *.test.ts que encontra. A cópia reúne os arquivos rastreados e os novos que o Git não ignora, com a exclusão abaixo.
set -euo pipefail
cd "$(dirname "$0")/.."
# A cópia usa as pastas do produto e as ferramentas públicas, inclusive os testes novos.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git ls-files -z --cached --others --exclude-standard -- hooks tests tools commands types sounds .claude-plugin README.md LICENSE tsconfig.json ':!tests/privado/**' ':!.claude-plugin/types/**' | while IFS= read -r -d '' f; do
  # O cp do macOS não tem --parents: a pasta é criada antes.
  if [ -f "$f" ]; then mkdir -p "$tmp/$(dirname "$f")" && cp -- "$f" "$tmp/$f"; fi
done
cd "$tmp"
bun tools/checar-material-publico.mjs
# Controle positivo na própria cópia: o verificador precisa apontar uma ocorrência em tools/.
controle=$(mktemp tools/controle.XXXXXXXX)
printf 'Q%s:\n' 314 > "$controle"
if achados=$(bun tools/checar-material-publico.mjs) || [[ "$achados" != *"$controle:1: decisão numerada"* ]]; then
  echo 'O verificador não detectou o controle positivo em tools/.' >&2
  exit 1
fi
unlink "$controle"
echo 'Controle positivo em tools/ detectado'
bun tests/exemplo-readme.mjs
CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1 claude plugin test .
