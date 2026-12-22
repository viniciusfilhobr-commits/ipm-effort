// Dados gerados para o guia de modelos. Não edite à mão.
const dados = {
  "versao": 1,
  "fonte": "Artificial Analysis · Intelligence Index v5.1 · 15 configurações · 21 dez 2026",
  "regras": [
    "Detectar a tarefa pelas palavras-chave do pedido; sem correspondência, usa a tarefa geral.",
    "Começar pelo custo-benefício: é a classe padrão.",
    "Com orçamento em US$ por tarefa, pegar a classe mais alta que caiba nele.",
    "A classe melhor só usa o max quando ele ganha 5 pontos ou mais (60 em Elo) do degrau abaixo; senão, fica o xhigh.",
    "Se o resultado for reprovado na revisão, refazer uma vez na classe seguinte (mediano e depois melhor); sem mediano, pula direto para o melhor.",
    "Pular os modelos de armadilhas, com o motivo de cada um.",
    "Se a tarefa envolve nomes, datas ou números e o modelo for um GPT, pedir revisão dos fatos."
  ],
  "modelos": [
    {
      "id": "gpt-low",
      "nome": "GPT-6.2 Sol (low)",
      "familia": "gpt",
      "esforco": "low",
      "custo": 0.22,
      "indice": 36
    },
    {
      "id": "gpt-medium",
      "nome": "GPT-6.2 Sol (medium)",
      "familia": "gpt",
      "esforco": "medium",
      "custo": 0.47,
      "indice": 48
    },
    {
      "id": "sonnet-low",
      "nome": "Claude Sonnet 5.6 (low)",
      "familia": "sonnet",
      "esforco": "low",
      "custo": 0.56,
      "indice": 46
    },
    {
      "id": "gpt-high",
      "nome": "GPT-6.2 Sol (high)",
      "familia": "gpt",
      "esforco": "high",
      "custo": 0.65,
      "indice": 51
    },
    {
      "id": "gpt-xhigh",
      "nome": "GPT-6.2 Sol (xhigh)",
      "familia": "gpt",
      "esforco": "xhigh",
      "custo": 0.73,
      "indice": 52
    },
    {
      "id": "sonnet-medium",
      "nome": "Claude Sonnet 5.6 (medium)",
      "familia": "sonnet",
      "esforco": "medium",
      "custo": 0.74,
      "indice": 49
    },
    {
      "id": "gpt-max",
      "nome": "GPT-6.2 Sol (max)",
      "familia": "gpt",
      "esforco": "max",
      "custo": 1.14,
      "indice": 54
    },
    {
      "id": "sonnet-high",
      "nome": "Claude Sonnet 5.6 (high)",
      "familia": "sonnet",
      "esforco": "high",
      "custo": 1.42,
      "indice": 54
    },
    {
      "id": "opus-low",
      "nome": "Claude Opus 5.6 (low)",
      "familia": "opus",
      "esforco": "low",
      "custo": 1.44,
      "indice": 59
    },
    {
      "id": "opus-medium",
      "nome": "Claude Opus 5.6 (medium)",
      "familia": "opus",
      "esforco": "medium",
      "custo": 1.62,
      "indice": 59
    },
    {
      "id": "opus-high",
      "nome": "Claude Opus 5.6 (high)",
      "familia": "opus",
      "esforco": "high",
      "custo": 2.2,
      "indice": 61
    },
    {
      "id": "sonnet-xhigh",
      "nome": "Claude Sonnet 5.6 (xhigh)",
      "familia": "sonnet",
      "esforco": "xhigh",
      "custo": 2.83,
      "indice": 57
    },
    {
      "id": "opus-xhigh",
      "nome": "Claude Opus 5.6 (xhigh)",
      "familia": "opus",
      "esforco": "xhigh",
      "custo": 3.48,
      "indice": 62
    },
    {
      "id": "sonnet-max",
      "nome": "Claude Sonnet 5.6 (max)",
      "familia": "sonnet",
      "esforco": "max",
      "custo": 7.89,
      "indice": 59
    },
    {
      "id": "opus-max",
      "nome": "Claude Opus 5.6 (max)",
      "familia": "opus",
      "esforco": "max",
      "custo": 11.56,
      "indice": 65
    }
  ],
  "tarefas": [
    {
      "id": "video",
      "nome": "Vídeo feito em código",
      "teste": "Code2Video-AA (sem nota dos 5.6)",
      "palavras": [
        "remotion",
        "vinheta",
        "motion",
        "animacao",
        "video",
        "reel",
        "legenda",
        "after effects",
        "premiere",
        "storyboard",
        "render"
      ],
      "classes": {
        "custoBeneficio": {
          "modelo": "sonnet-medium"
        },
        "mediano": {
          "modelo": "opus-low"
        },
        "melhor": {
          "modelo": "opus-high"
        }
      },
      "observacao": "O teste de vídeo em código ainda não mediu os 5.6: a escolha segue as notas de programação e o índice geral."
    },
    {
      "id": "programacao",
      "nome": "Programação em projetos",
      "teste": "FrontierCode-AA 2.0",
      "palavras": [
        "codigo",
        "programar",
        "funcao",
        "bug",
        "refator",
        "typescript",
        "javascript",
        "python",
        "react",
        "componente",
        "repositorio"
      ],
      "classes": {
        "custoBeneficio": {
          "modelo": "sonnet-medium",
          "nota": "48%"
        },
        "mediano": null,
        "melhor": {
          "modelo": "opus-low",
          "nota": "54%, igual ou acima dos níveis mais altos"
        }
      }
    },
    {
      "id": "terminal",
      "nome": "Automação no terminal (FFmpeg, scripts)",
      "teste": "Terminal-Bench 4.1",
      "palavras": [
        "ffmpeg",
        "terminal",
        "shell",
        "bash",
        "zsh",
        "cli",
        "comando",
        "pipeline",
        "automatizar"
      ],
      "classes": {
        "custoBeneficio": {
          "modelo": "gpt-high",
          "nota": "58%"
        },
        "mediano": {
          "modelo": "opus-low",
          "nota": "65%"
        },
        "melhor": {
          "modelo": "opus-xhigh",
          "nota": "69%"
        }
      }
    },
    {
      "id": "fluxos",
      "nome": "Fluxos entre apps e ferramentas",
      "teste": "AutomationBench-AA",
      "palavras": [
        "zapier",
        "n8n",
        "webhook",
        "integracao",
        "fluxo",
        "clickup",
        "notion",
        "planilha",
        "drive",
        "mcp",
        "conectar"
      ],
      "classes": {
        "custoBeneficio": {
          "modelo": "sonnet-low",
          "nota": "74%"
        },
        "mediano": {
          "modelo": "opus-medium",
          "nota": "82%"
        },
        "melhor": {
          "modelo": "opus-max",
          "nota": "92%"
        }
      }
    },
    {
      "id": "imagem",
      "nome": "Leitura de imagem e frames",
      "teste": "MMMU-Pro (sem nota dos 5.6)",
      "palavras": [
        "imagem",
        "foto",
        "print",
        "screenshot",
        "frame",
        "quadro",
        "ocr",
        "diagrama",
        "grafico",
        "capa"
      ],
      "classes": {
        "custoBeneficio": {
          "modelo": "sonnet-medium"
        },
        "mediano": {
          "modelo": "opus-low"
        },
        "melhor": {
          "modelo": "opus-high"
        }
      },
      "observacao": "O teste de leitura de imagem ainda não mediu os 5.6: a escolha segue o índice geral."
    },
    {
      "id": "escritorio",
      "nome": "Trabalho de escritório",
      "teste": "GDPval-AA v2.1 (Elo)",
      "palavras": [
        "email",
        "e-mail",
        "proposta",
        "contrato",
        "apresentacao",
        "slides",
        "ata",
        "oficio",
        "cronograma",
        "orcamento"
      ],
      "classes": {
        "custoBeneficio": {
          "modelo": "sonnet-medium",
          "nota": "1609"
        },
        "mediano": {
          "modelo": "sonnet-high",
          "nota": "1709"
        },
        "melhor": {
          "modelo": "sonnet-xhigh",
          "nota": "1751"
        }
      }
    },
    {
      "id": "relatorios",
      "nome": "Relatórios e análises",
      "teste": "AA-Briefcase v1.1 (Elo)",
      "palavras": [
        "relatorio",
        "analise",
        "analisar",
        "pesquisa",
        "levantamento",
        "comparativo",
        "diagnostico",
        "metricas"
      ],
      "classes": {
        "custoBeneficio": {
          "modelo": "gpt-xhigh",
          "nota": "1571"
        },
        "mediano": {
          "modelo": "opus-medium",
          "nota": "1647"
        },
        "melhor": {
          "modelo": "opus-xhigh",
          "nota": "1702"
        }
      }
    },
    {
      "id": "pdf",
      "nome": "Leitura de documentos e PDFs",
      "teste": "GDP.pdf",
      "palavras": [
        "pdf",
        "escaneado",
        "extrair"
      ],
      "classes": {
        "custoBeneficio": {
          "modelo": "gpt-low",
          "nota": "40%"
        },
        "mediano": null,
        "melhor": {
          "modelo": "gpt-xhigh",
          "nota": "45%"
        }
      }
    },
    {
      "id": "conhecimento",
      "nome": "Conhecimento sem inventar",
      "teste": "AA-Omniscience v1.1 (nota líquida)",
      "palavras": [
        "fatos",
        "quando foi",
        "quem foi",
        "quanto custa",
        "biografia",
        "historia de",
        "referencia"
      ],
      "classes": {
        "custoBeneficio": {
          "modelo": "sonnet-low",
          "nota": "56"
        },
        "mediano": {
          "modelo": "opus-low",
          "nota": "65"
        },
        "melhor": {
          "modelo": "opus-xhigh",
          "nota": "67"
        }
      }
    },
    {
      "id": "escrita",
      "nome": "Escrita expressiva",
      "teste": "escrita expressiva (sem nota dos 5.6)",
      "palavras": [
        "roteiro",
        "copy",
        "artigo",
        "conto",
        "discurso",
        "narracao",
        "redacao",
        "reescrever",
        "manifesto"
      ],
      "classes": {
        "custoBeneficio": null,
        "mediano": null,
        "melhor": {
          "modelo": "opus-high"
        }
      },
      "observacao": "O teste de escrita ainda não mediu os 5.6; na versão 5.5 o Opus foi o melhor. Em roteiro com nomes, datas e números, confira os fatos."
    },
    {
      "id": "geral",
      "nome": "Uso geral",
      "teste": "Intelligence Index v5.1",
      "palavras": [],
      "classes": {
        "custoBeneficio": {
          "modelo": "gpt-xhigh",
          "nota": "índice 52"
        },
        "mediano": {
          "modelo": "opus-low",
          "nota": "índice 59"
        },
        "melhor": {
          "modelo": "opus-xhigh",
          "nota": "índice 62"
        }
      }
    }
  ],
  "armadilhas": [
    {
      "modelos": [
        "opus-max"
      ],
      "tarefas": [
        "video",
        "programacao",
        "terminal",
        "imagem",
        "escritorio",
        "relatorios",
        "pdf",
        "conhecimento",
        "escrita",
        "geral"
      ],
      "motivo": "índice 65 contra 62 do xhigh, por 3 vezes o custo (US$ 11,56 contra US$ 3,48)"
    },
    {
      "modelos": [
        "sonnet-max"
      ],
      "tarefas": [],
      "motivo": "índice 59, o mesmo do Opus 5.6 (low), que custa 5 vezes menos"
    },
    {
      "modelos": [
        "sonnet-high",
        "sonnet-xhigh"
      ],
      "tarefas": [
        "video",
        "programacao",
        "terminal",
        "fluxos",
        "imagem",
        "relatorios",
        "pdf",
        "conhecimento",
        "escrita",
        "geral"
      ],
      "motivo": "o Opus 5.6 (low) tem índice 59, contra 54 e 57, pelo preço do Sonnet em high (US$ 1,44 contra US$ 1,42)"
    }
  ],
  "avisoFatos": {
    "modelos": [
      "gpt-low",
      "gpt-medium",
      "gpt-high",
      "gpt-xhigh",
      "gpt-max"
    ],
    "tarefas": [
      "conhecimento",
      "escrita",
      "relatorios"
    ],
    "motivo": "quando não sabe, inventa em 55% a 66% das vezes (o Opus 5.6 fica entre 31% e 36%); revise nomes, datas e números"
  }
} as const
export default dados
