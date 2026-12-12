// GERADO por tools/gerar-modelos.sh a partir de data/effortless-modelos.json. Não edite à mão.
const dados = {
  "versao": 1,
  "fonte": "Artificial Analysis · Intelligence Index v5.0.1 · 15 configurações · 12 nov 2026",
  "regras": [
    "Detectar a tarefa pelas palavras-chave do pedido; sem correspondência, usa a tarefa geral.",
    "Começar pelo custo-benefício: é a classe padrão.",
    "Com orçamento em US$ por tarefa, pegar a classe mais alta que caiba nele.",
    "Se o resultado for reprovado na revisão, refazer uma vez na classe seguinte (mediano e depois melhor); sem mediano, pula direto para o melhor.",
    "Pular os modelos de armadilhas, com o motivo de cada um.",
    "Se a tarefa envolve nomes, datas ou números e o modelo for um Opus abaixo do max, pedir revisão dos fatos."
  ],
  "modelos": [
    {
      "id": "gpt-low",
      "nome": "GPT-6.1 Sol (low)",
      "familia": "gpt",
      "esforco": "low",
      "custo": 0.16,
      "indice": 35
    },
    {
      "id": "gpt-medium",
      "nome": "GPT-6.1 Sol (medium)",
      "familia": "gpt",
      "esforco": "medium",
      "custo": 0.36,
      "indice": 46
    },
    {
      "id": "sonnet-low",
      "nome": "Claude Sonnet 5.5 (low)",
      "familia": "sonnet",
      "esforco": "low",
      "custo": 0.51,
      "indice": 26
    },
    {
      "id": "gpt-high",
      "nome": "GPT-6.1 Sol (high)",
      "familia": "gpt",
      "esforco": "high",
      "custo": 0.59,
      "indice": 50
    },
    {
      "id": "gpt-xhigh",
      "nome": "GPT-6.1 Sol (xhigh)",
      "familia": "gpt",
      "esforco": "xhigh",
      "custo": 0.76,
      "indice": 52
    },
    {
      "id": "sonnet-medium",
      "nome": "Claude Sonnet 5.5 (medium)",
      "familia": "sonnet",
      "esforco": "medium",
      "custo": 0.78,
      "indice": 31
    },
    {
      "id": "opus-low",
      "nome": "Claude Opus 5.5 (low)",
      "familia": "opus",
      "esforco": "low",
      "custo": 0.98,
      "indice": 35
    },
    {
      "id": "gpt-max",
      "nome": "GPT-6.1 Sol (max)",
      "familia": "gpt",
      "esforco": "max",
      "custo": 1.27,
      "indice": 55
    },
    {
      "id": "sonnet-high",
      "nome": "Claude Sonnet 5.5 (high)",
      "familia": "sonnet",
      "esforco": "high",
      "custo": 1.64,
      "indice": 42
    },
    {
      "id": "opus-medium",
      "nome": "Claude Opus 5.5 (medium)",
      "familia": "opus",
      "esforco": "medium",
      "custo": 2.45,
      "indice": 48
    },
    {
      "id": "opus-high",
      "nome": "Claude Opus 5.5 (high)",
      "familia": "opus",
      "esforco": "high",
      "custo": 3.46,
      "indice": 52
    },
    {
      "id": "sonnet-xhigh",
      "nome": "Claude Sonnet 5.5 (xhigh)",
      "familia": "sonnet",
      "esforco": "xhigh",
      "custo": 4.09,
      "indice": 50
    },
    {
      "id": "opus-xhigh",
      "nome": "Claude Opus 5.5 (xhigh)",
      "familia": "opus",
      "esforco": "xhigh",
      "custo": 6.05,
      "indice": 57
    },
    {
      "id": "sonnet-max",
      "nome": "Claude Sonnet 5.5 (max)",
      "familia": "sonnet",
      "esforco": "max",
      "custo": 10.02,
      "indice": 55
    },
    {
      "id": "opus-max",
      "nome": "Claude Opus 5.5 (max)",
      "familia": "opus",
      "esforco": "max",
      "custo": 10.04,
      "indice": 59
    }
  ],
  "tarefas": [
    {
      "id": "video",
      "nome": "Vídeo feito em código",
      "teste": "Code2Video-AA (Elo)",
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
          "modelo": "gpt-max",
          "nota": "1369"
        },
        "mediano": {
          "modelo": "opus-xhigh",
          "nota": "empata com o max em terminal, 1 ponto atrás em imagem, 40% mais barato"
        },
        "melhor": {
          "modelo": "opus-max",
          "nota": "1536"
        }
      }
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
          "modelo": "gpt-max",
          "nota": "41%"
        },
        "mediano": null,
        "melhor": {
          "modelo": "opus-max",
          "nota": "46%"
        }
      }
    },
    {
      "id": "terminal",
      "nome": "Automação no terminal (FFmpeg, scripts)",
      "teste": "Terminal-Bench 4.0",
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
          "modelo": "gpt-max",
          "nota": "56%"
        },
        "mediano": null,
        "melhor": {
          "modelo": "sonnet-max",
          "nota": "64%"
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
          "modelo": "gpt-xhigh",
          "nota": "67%"
        },
        "mediano": null,
        "melhor": {
          "modelo": "sonnet-max",
          "nota": "72%"
        }
      }
    },
    {
      "id": "imagem",
      "nome": "Leitura de imagem e frames",
      "teste": "MMMU-Pro",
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
          "modelo": "gpt-low",
          "nota": "83%"
        },
        "mediano": null,
        "melhor": {
          "modelo": "opus-max",
          "nota": "88%"
        }
      }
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
          "modelo": "gpt-max",
          "nota": "1608"
        },
        "mediano": null,
        "melhor": {
          "modelo": "opus-max",
          "nota": "1866"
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
          "modelo": "sonnet-high",
          "nota": "1634"
        },
        "mediano": null,
        "melhor": {
          "modelo": "sonnet-max",
          "nota": "1816"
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
          "modelo": "gpt-high",
          "nota": "32%"
        },
        "mediano": null,
        "melhor": {
          "modelo": "gpt-high",
          "nota": "32%"
        }
      }
    },
    {
      "id": "conhecimento",
      "nome": "Conhecimento sem inventar",
      "teste": "AA-Omniscience (nota líquida)",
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
          "modelo": "gpt-xhigh",
          "nota": "42"
        },
        "mediano": null,
        "melhor": {
          "modelo": "opus-max",
          "nota": "48"
        }
      }
    },
    {
      "id": "escrita",
      "nome": "Escrita expressiva",
      "teste": "escrita expressiva (nota de 100)",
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
          "modelo": "opus-max",
          "nota": "90 de 100, contra 73 do Sonnet max e 53 do GPT Sol max"
        }
      },
      "observacao": "O teste não mediu as versões mais baratas: sem custo-benefício nem mediano, vai direto para o melhor. Em roteiro com nomes, datas e números, confira os fatos."
    },
    {
      "id": "geral",
      "nome": "Uso geral",
      "teste": "Intelligence Index v5.0.1",
      "palavras": [],
      "classes": {
        "custoBeneficio": {
          "modelo": "gpt-xhigh",
          "nota": "índice 52"
        },
        "mediano": {
          "modelo": "gpt-max",
          "nota": "índice 55"
        },
        "melhor": {
          "modelo": "opus-max",
          "nota": "índice 59"
        }
      }
    }
  ],
  "armadilhas": [
    {
      "modelos": [
        "sonnet-max"
      ],
      "tarefas": [
        "video"
      ],
      "motivo": "custa o mesmo que o Opus 5.5 (max) e tem nota de vídeo menor (1443 contra 1536); só compensa se o trabalho for quase todo automação no terminal"
    },
    {
      "modelos": [
        "opus-high"
      ],
      "tarefas": [],
      "motivo": "empata com o GPT-6.1 Sol (max) em terminal e imagem, custando quase 3 vezes mais"
    },
    {
      "modelos": [
        "sonnet-low",
        "sonnet-medium"
      ],
      "tarefas": [],
      "motivo": "índices 26 e 31, abaixo do GPT-6.1 Sol (low), que tem 35 e é o mais barato da lista"
    },
    {
      "modelos": [
        "opus-low",
        "opus-medium",
        "sonnet-xhigh"
      ],
      "tarefas": [],
      "motivo": "o GPT-6.1 Sol (medium e high) entrega índice igual ou maior por uma fração do custo"
    }
  ],
  "avisoFatos": {
    "modelos": [
      "opus-low",
      "opus-medium",
      "opus-high",
      "opus-xhigh"
    ],
    "tarefas": [
      "conhecimento",
      "escrita"
    ],
    "motivo": "o Opus abaixo do max é o que mais sabe, mas o que mais inventa quando não sabe (taxa de não alucinação entre 33% e 36%); revise nomes, datas e números ou use o Sonnet 5.5 (max), que teve 57%"
  }
} as const
export default dados
