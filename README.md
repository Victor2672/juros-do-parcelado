# 💳 Juros do parcelado

Descobre a taxa de juros real de uma compra parcelada a partir do preço à vista, do valor da parcela e do número de parcelas.

**[Testar online](https://victorsa.com.br/projetos/juros-do-parcelado/)**

![Compra de R$ 1.000 em 12 parcelas de R$ 100, com taxa de 2,92% ao mês](tela.png)

## Como funciona

- A taxa não tem fórmula direta. O código a encontra por **bisseção**: testa um valor no meio do intervalo e corta metade a cada passo.
- O resultado é comparado com o **CDI do dia**, buscado na API do Banco Central.

## Decisões

- **Se o Banco Central não responder**, a taxa continua sendo calculada e só a comparação some.
- **O CDI fica guardado por 12 horas** no navegador, para não repetir a consulta.
- **O valor da API é validado:** fora de uma faixa plausível, é descartado.

## Como rodar

Baixe o repositório e abra o `index.html` no navegador. Não há dependências nem etapa de build.

## Testes

Precisa do Node.js 20 ou mais novo.

```bash
npm test
```

São 20 casos. Os valores esperados vieram de outro método de cálculo, para o teste não repetir um erro do próprio código.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `juros-parcelado.js` | Cálculo e tela |
| `indicadores.js` | Busca do CDI |
| `numeros-br.js` | Lê e formata números como `1.234,56` |

## Limitações

- Considera parcelas iguais e sem tarifas. Com seguro, taxa de cadastro ou IOF, o custo total é maior.

Feito com apoio de IA na programação.
