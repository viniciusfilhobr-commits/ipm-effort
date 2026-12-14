# Segurança e privacidade

## O que passa pelo Claude Code

Quando o juiz de esforço é acionado, o IPM Effort envia o pedido e o contexto recente ao Haiku em uma chamada adicional pelo próprio Claude Code. O plugin usa a conta conectada no Claude Code.

A compactação pelo Haiku inclui trechos da conversa, chamadas de ferramentas e seus resultados. Esses dados podem conter conteúdo de arquivos do projeto. A avaliação de quando continuar em outro chat também usa trechos da conversa.

## O que fica na máquina

- O plugin lê as configurações do Claude Code, as regras do projeto e o perfil local, quando existem. O mapa de imports relê arquivos do projeto acessados pelas ferramentas.
- O estado das fases e das sessões em `~/.claude/ipm-esforco/` pode incluir a área e o nome do projeto.
- O estado do plugin guarda a última escolha do juiz, com o motivo dela, para retomar o chat. O motivo pode repetir palavras do pedido. Ele fica só na sua máquina.
- O handoff completo pode criar ou reescrever `HANDOFF.md` na raiz do projeto. Revise o arquivo antes de compartilhá-lo.
- O log de diagnóstico é opcional. Para ativá-lo, defina `IPM_EFFORT_LOG` com qualquer valor não vazio. Na ausência dessa variável, vale `EFFORTLESS_LOG`. Em `dev-mods`, o log já vem ligado.
- O destino é sempre `ipm-esforco-proof.log` na pasta temporária. O log registra códigos, modelos, níveis de esforço, tempos, contagens e tamanhos. Não grava o texto dos pedidos, motivos do juiz, descrições de agentes ou nomes de projetos.

## Atualizações e relato de falhas

A busca de atualizações está desligada. Para atualizar, rode `claude plugin update ipm-esforco@ipm-esforco-local` no terminal.

Falha de segurança não vai em issue pública. Use o relato privado do GitHub: aba **Security**, botão **Report a vulnerability**. Ao relatar, evite publicar dados privados, credenciais ou detalhes que exponham outras pessoas.

## Para quem contribui

Nunca ponha chave, token ou senha no código: use variável de ambiente. O `bash tools/test.sh` roda o gitleaks antes dos testes e falha se achar segredo.
