#!/usr/bin/env bash
# Testa o IPM Effort numa cópia da árvore de trabalho. O comando `claude plugin test .` roda todos os arquivos
# *.test.ts que encontra. A cópia reúne os arquivos rastreados e os novos que o Git não ignora, com a exclusão abaixo.
set -euo pipefail
cd "$(dirname "$0")/.."
# A cópia usa as pastas do produto e as ferramentas públicas, inclusive os testes novos.
base=$(mktemp -d)
trap 'rm -rf "$base"' EXIT
tmp="$base/copia"
isca="$base/controle"
mkdir "$tmp" "$isca"
git ls-files -z --cached --others --exclude-standard -- hooks tests tools commands types sounds .claude-plugin chat-skill README.md LICENSE SECURITY.md tsconfig.json ':!tests/privado/**' ':!.claude-plugin/types/**' | while IFS= read -r -d '' f; do
  # O cp do macOS não tem --parents: a pasta é criada antes.
  if [ -f "$f" ]; then mkdir -p "$tmp/$(dirname "$f")" && cp -- "$f" "$tmp/$f"; fi
done
cd "$tmp"
# Segredo nunca entra: gitleaks na cópia, com controle positivo (um token falso precisa ser pego).
if ! command -v gitleaks >/dev/null; then
  echo 'gitleaks não instalado: https://github.com/gitleaks/gitleaks#installing' >&2
  exit 1
fi
printf 'token = "ghp_%s"\n' "$(LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 36)" > "$isca/token.txt"
codigo=0
gitleaks dir "$isca" --exit-code 42 --no-banner -l error || codigo=$?
if [[ $codigo -ne 42 ]]; then
  echo "Gitleaks no controle retornou $codigo (esperado 42)." >&2
  exit 1
fi
codigo=0
gitleaks dir "$tmp" --exit-code 42 --no-banner -l error || codigo=$?
if [[ $codigo -ne 0 ]]; then
  echo "Gitleaks na cópia retornou $codigo (esperado 0)." >&2
  exit 1
fi
echo 'Nenhum segredo na cópia'
bun tools/checar-material-publico.mjs
# O pacote da skill do chat traz só a pasta e o SKILL.md, idêntico ao arquivo da pasta.
[ "$(unzip -Z1 chat-skill/ipm-effort.zip | sort | tr '\n' ' ')" = "ipm-effort/ ipm-effort/SKILL.md " ] || { echo 'ipm-effort.zip: lista de arquivos errada' >&2; exit 1; }
unzip -p chat-skill/ipm-effort.zip ipm-effort/SKILL.md | cmp -s - chat-skill/ipm-effort/SKILL.md || { echo 'ipm-effort.zip difere do SKILL.md' >&2; exit 1; }
echo 'pacote da skill do chat confere'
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
