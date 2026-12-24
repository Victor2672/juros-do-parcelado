// Testes (Node, sem dependências) da calculadora "Juros do parcelado". Rodar: npm test
// Os valores esperados foram calculados por um SEGUNDO método independente (secante em Decimal, Python), não
// pela mesma bisseção do código — assim o teste não repete um erro da própria implementação.
const assert = require("assert");
const { lerNumero, taxaMensal, calcular, textoParaCompartilhar } = require("./juros-parcelado.js");

let ok = 0;
const caso = (nome, fn) => {
  try { fn(); ok++; } catch (e) { console.error("FALHOU:", nome, "\n ", e.message); process.exitCode = 1; }
};
const perto = (real, esperado, tol, msg) => assert.ok(Math.abs(real - esperado) <= tol, (msg || "") + " esperado " + esperado + " obtido " + real);

// ---------- leitura de números no padrão brasileiro ----------
caso("lerNumero entende os formatos brasileiros", () => {
  assert.equal(lerNumero("1.234,56"), 1234.56);
  assert.equal(lerNumero("1234,56"), 1234.56);
  assert.equal(lerNumero("R$ 1.234,56"), 1234.56);
  assert.equal(lerNumero("1234.56"), 1234.56);
  assert.equal(lerNumero("1.234.567"), 1234567);
  assert.equal(lerNumero("100"), 100);
  assert.ok(Number.isNaN(lerNumero("")));
  assert.ok(Number.isNaN(lerNumero("abc")));
});

// ---------- taxa: casos conferidos por método independente ----------
caso("12x de 100 sobre 1.000 = 2,922854% ao mês", () => {
  perto(taxaMensal(1000, 100, 12) * 100, 2.922854, 1e-5);
});
caso("10x de 250 sobre 2.000 = 4,277498% ao mês", () => {
  perto(taxaMensal(2000, 250, 10) * 100, 4.277498, 1e-5);
});
caso("a taxa não depende da escala (3.500 / 350 / 12 dá igual a 1.000 / 100 / 12)", () => {
  perto(taxaMensal(3500, 350, 12), taxaMensal(1000, 100, 12), 1e-12);
});
caso("1 parcela de 1.050 sobre 1.000 = 5% exato", () => {
  perto(taxaMensal(1000, 1050, 1) * 100, 5, 1e-6);
});
caso("24x de 80 sobre 1.000 = 6,043558% ao mês (juro alto)", () => {
  perto(taxaMensal(1000, 80, 24) * 100, 6.043558, 1e-5);
});
caso("taxa 0 quando o total pago é igual ao financiado", () => {
  assert.equal(taxaMensal(1000, 100, 10), 0);
  assert.equal(taxaMensal(1000, 125, 8), 0);
});
caso("entradas inválidas devolvem null, sem quebrar", () => {
  for (const [a, b, c] of [[0, 100, 12], [1000, 0, 12], [1000, 100, 0], [-5, 100, 12], [NaN, 1, 1], [1000, 100, Infinity]]) {
    assert.equal(taxaMensal(a, b, c), null);
  }
});

// ---------- calcular(): entrada, 1ª parcela no ato, totais ----------
caso("totais: à vista 1.000, 12x de 100", () => {
  const r = calcular({ valorAvista: 1000, parcela: 100, n: 12 });
  perto(r.totalPago, 1200, 1e-9);
  perto(r.jurosTotais, 200, 1e-9);
  perto(r.aMaisPct, 20, 1e-9);
  perto(r.taxaMensalPct, 2.922854, 1e-5);
  perto(r.taxaAnualPct, 41.2999, 1e-3);
  assert.equal(r.semJuros, false);
});
caso("com entrada de 200 (10x de 100): financia 800 e dá 4,277498%", () => {
  const r = calcular({ valorAvista: 1000, parcela: 100, n: 10, entrada: 200 });
  perto(r.financiado, 800, 1e-9);
  perto(r.totalPago, 1200, 1e-9);
  perto(r.taxaMensalPct, 4.277498, 1e-5);
});
caso("1ª parcela no ato: 12x de 100 viram entrada de 100 + 11 parcelas (3,503153%)", () => {
  const r = calcular({ valorAvista: 1000, parcela: 100, n: 12, primeiraNoAto: true });
  perto(r.entradaTotal, 100, 1e-9);
  perto(r.financiado, 900, 1e-9);
  perto(r.totalPago, 1200, 1e-9);
  perto(r.taxaMensalPct, 3.503153, 1e-5);
  assert.ok(r.taxaMensalPct > calcular({ valorAvista: 1000, parcela: 100, n: 12 }).taxaMensalPct, "pagar a 1ª no ato sempre encarece a taxa");
});
caso("sem juros de verdade (10x de 100 sobre 1.000)", () => {
  const r = calcular({ valorAvista: 1000, parcela: 100, n: 10 });
  assert.equal(r.semJuros, true);
  assert.equal(r.taxaMensalPct, 0);
  assert.equal(r.jurosTotais, 0);
});
caso("parcelado MAIS BARATO que à vista (raro) é tratado como desconto, não como erro", () => {
  const r = calcular({ valorAvista: 1000, parcela: 90, n: 10 });
  assert.equal(r.desconto, true);
  assert.ok(r.jurosTotais < 0);
});

// ---------- validações ----------
caso("mensagens de erro claras", () => {
  assert.match(calcular({ valorAvista: 0, parcela: 100, n: 12 }).erro, /Preencha/);
  assert.match(calcular({ valorAvista: 1000, parcela: 100, n: 12, entrada: 1000 }).erro, /entrada/);
  assert.match(calcular({ valorAvista: 1000, parcela: 100, n: 1, primeiraNoAto: true }).erro, /pelo menos 2/);
  assert.match(calcular({ valorAvista: 1000, parcela: 100, n: 9999 }).erro, /480/);
});

// ---------- comparação com o CDI ----------
caso("taxa maior que o CDI => pagar à vista tende a compensar", () => {
  const r = calcular({ valorAvista: 1000, parcela: 100, n: 12, cdiAnualPct: 13.65 });
  assert.equal(r.veredito.id, "avista");
  perto(r.cdiMensalPct, 1.071983, 1e-5); // (1,1365)^(1/12) - 1, conferido em Python: 0,010719830392
  assert.ok(r.vezesCdi > 2.5 && r.vezesCdi < 3, "vezes o CDI: " + r.vezesCdi);
});
caso("taxa menor que o CDI => parcelar pode compensar", () => {
  const r = calcular({ valorAvista: 1000, parcela: 85, n: 12, cdiAnualPct: 13.65 }); // ~0,51% a.m.
  assert.ok(r.taxaMensalPct < r.cdiMensalPct, "taxa " + r.taxaMensalPct);
  assert.equal(r.veredito.id, "parcelar");
});
caso("sem juros => parcelar tende a compensar", () => {
  const r = calcular({ valorAvista: 1000, parcela: 100, n: 10, cdiAnualPct: 13.65 });
  assert.equal(r.veredito.id, "parcelar");
});
caso("sem CDI (API fora do ar) não há veredito, mas a taxa continua correta", () => {
  const r = calcular({ valorAvista: 1000, parcela: 100, n: 12 });
  assert.equal(r.veredito, undefined);
  perto(r.taxaMensalPct, 2.922854, 1e-5);
});
caso("o veredito nunca fala de garantia de lucro", () => {
  for (const p of [100, 85, 125]) {
    const r = calcular({ valorAvista: 1000, parcela: p, n: 10, cdiAnualPct: 13.65 });
    if (r.veredito) assert.ok(!/garant/i.test(r.veredito.texto), r.veredito.texto);
  }
});

// ---------- compartilhamento ----------
caso("o texto compartilhado só tem números gerais e o link da ferramenta", () => {
  const r = calcular({ valorAvista: 1234.56, parcela: 123.45, n: 12 });
  const t = textoParaCompartilhar(r);
  assert.match(t, /ao mês/);
  assert.match(t, /victorsa\.com\.br\/projetos\/juros-do-parcelado/);
  assert.ok(!t.includes("1234") && !t.includes("123,45") && !t.includes("1.234"), "não deve vazar os valores da compra: " + t);
  assert.match(textoParaCompartilhar(calcular({ valorAvista: 1000, parcela: 100, n: 10 })), /sem juros/i);
});

console.log(process.exitCode ? "\njuros-parcelado: HÁ FALHAS" : "juros-parcelado: " + ok + " casos OK");
