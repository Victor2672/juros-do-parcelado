// "Juros do parcelado": descobre a TAXA DE JUROS REAL de uma compra parcelada, a partir de três números que a
// pessoa sempre sabe (preço à vista, valor da parcela e número de parcelas), e compara com o CDI do dia.
// Responde também "parcelar ou pagar à vista?": se o parcelado é "sem juros", a parcela é o preço parcelado ÷
// número de parcelas, e a taxa embutida mostra quanto o desconto à vista realmente vale.
//
// 100% no navegador, sem login e sem IA. A única chamada externa é a busca do CDI no Banco Central
// (indicadores.js, opcional: sem ela só some a comparação). Nada que a pessoa digita é enviado.
//
// Matemática: financiado = preço à vista − entrada; PV = PMT · (1 − (1+i)^−N) / i, resolvido por bisseção
// (a função é estritamente decrescente em i). Parcelas postecipadas (a 1ª vence em 30 dias), a não ser que a
// pessoa marque "a 1ª parcela é paga no ato", que vira entrada + (n−1) parcelas.
(function (raiz) {
  "use strict";

  // Leitura/formatação de números brasileiros: numeros-br.js (compartilhado com a Black Friday).
  const NB = typeof require !== "undefined" ? require("./numeros-br.js") : raiz.NumerosBR;
  const { lerNumero, brl, pct } = NB;

  // Taxa mensal i tal que pv = pmt * (1 - (1+i)^-n) / i. Devolve 0 quando o total pago é igual ou menor que o
  // financiado (sem juros), e null para entrada inválida.
  function taxaMensal(pv, pmt, n) {
    if (!(pv > 0) || !(pmt > 0) || !(n >= 1) || !Number.isFinite(pv + pmt + n)) return null;
    if (pmt * n <= pv * (1 + 1e-12)) return 0;
    const f = (i) => (pmt * (1 - Math.pow(1 + i, -n))) / i - pv; // decrescente em i
    let lo = 1e-12;
    let hi = 1;
    while (f(hi) > 0 && hi < 1e6) hi *= 2; // acha um teto
    for (let k = 0; k < 300; k++) {
      const meio = (lo + hi) / 2;
      if (f(meio) > 0) lo = meio;
      else hi = meio;
    }
    return (lo + hi) / 2;
  }

  const anual = (im) => Math.pow(1 + im, 12) - 1;
  const mensalDeAnual = (ia) => Math.pow(1 + ia, 1 / 12) - 1;

  // entrada: { valorAvista, parcela, n, entrada?, primeiraNoAto?, cdiAnualPct? }
  function calcular(e) {
    const valorAvista = e.valorAvista;
    const parcela = e.parcela;
    const n = Math.round(e.n);
    const entradaInformada = e.entrada > 0 ? e.entrada : 0;
    if (!(valorAvista > 0) || !(parcela > 0) || !(n >= 1)) return { erro: "Preencha o preço à vista, o valor da parcela e o número de parcelas." };
    if (n > 480) return { erro: "O número de parcelas parece alto demais (máximo 480)." };

    const entradaTotal = entradaInformada + (e.primeiraNoAto ? parcela : 0);
    const parcelasRestantes = n - (e.primeiraNoAto ? 1 : 0);
    const financiado = valorAvista - entradaTotal;
    if (financiado <= 0) return { erro: "A entrada (e a parcela paga no ato) não pode ser igual ou maior que o preço à vista." };
    if (parcelasRestantes < 1) return { erro: "Com a 1ª parcela no ato, é preciso ter pelo menos 2 parcelas." };

    const totalPago = entradaTotal + parcela * parcelasRestantes;
    const jurosTotais = totalPago - valorAvista;
    const im = taxaMensal(financiado, parcela, parcelasRestantes);

    const r = {
      valorAvista, parcela, n, entradaTotal, financiado, totalPago, jurosTotais,
      aMaisPct: (jurosTotais / valorAvista) * 100,
      taxaMensalPct: im * 100,
      taxaAnualPct: anual(im) * 100,
      semJuros: im === 0 && jurosTotais <= valorAvista * 1e-9,
      desconto: im === 0 && jurosTotais < -1e-9, // pagar parcelado sai MAIS barato que à vista (raro)
    };

    if (e.cdiAnualPct > 0) {
      const cdiMensal = mensalDeAnual(e.cdiAnualPct / 100);
      r.cdiAnualPct = e.cdiAnualPct;
      r.cdiMensalPct = cdiMensal * 100;
      r.vezesCdi = im / cdiMensal;
      if (r.semJuros || r.desconto) {
        r.veredito = { id: "parcelar", rotulo: "Sem juros: parcelar tende a compensar", texto: "O parcelado custa o mesmo que o à vista. Se o dinheiro render pelo menos o CDI enquanto você paga as parcelas, parcelar tende a compensar." };
      } else if (im > cdiMensal) {
        r.veredito = { id: "avista", rotulo: "Pagar à vista tende a compensar", texto: "A taxa embutida no parcelado é maior que o rendimento do CDI. Se você tem o dinheiro, pagar à vista (ou pedir desconto) tende a sair mais barato do que parcelar e investir a diferença." };
      } else {
        r.veredito = { id: "parcelar", rotulo: "Parcelar pode compensar", texto: "A taxa embutida é menor que o rendimento do CDI. Parcelar e deixar o dinheiro rendendo pode sair melhor, desde que você realmente invista a diferença e não gaste." };
      }
    }
    return r;
  }

  // Texto de compartilhamento: só números gerais, sem nome de produto nem loja.
  function textoParaCompartilhar(r) {
    if (r.semJuros) return "Calculei o parcelado de uma compra e descobri que é sem juros de verdade. Faça a conta da sua: https://victorsa.com.br/projetos/juros-do-parcelado/";
    return (
      "Descobri a taxa de juros real de uma compra parcelada: " + pct(r.taxaMensalPct) + " ao mês (" + pct(r.taxaAnualPct) + " ao ano), " +
      "pagando " + pct(r.aMaisPct) + " a mais que à vista. Faça a conta da sua compra: https://victorsa.com.br/projetos/juros-do-parcelado/"
    );
  }

  const api = { lerNumero, taxaMensal, calcular, textoParaCompartilhar, brl, pct };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  raiz.JurosParcelado = api;

  // ---------- interface ----------
  if (typeof document === "undefined") return;

  const el = (tag, classe, texto) => {
    const n = document.createElement(tag);
    if (classe) n.className = classe;
    if (texto !== undefined) n.textContent = texto;
    return n;
  };

  function wire() {
    const campoAvista = document.getElementById("valorAvista");
    const calcularBtn = document.getElementById("calcular");
    if (!campoAvista || !calcularBtn) return;
    const campoParcela = document.getElementById("parcela");
    const campoN = document.getElementById("nParcelas");
    const campoEntrada = document.getElementById("entrada");
    const campoAto = document.getElementById("primeiraNoAto");
    const aviso = document.getElementById("avisoCalc");
    const bloco = document.getElementById("jpResultado");
    const taxaEl = document.getElementById("jpTaxa");
    const detalhes = document.getElementById("jpDetalhes");
    const veredito = document.getElementById("jpVeredito");
    const vereditoTexto = document.getElementById("jpVereditoTexto");
    const cdiInfo = document.getElementById("jpCdiInfo");
    const compartilhar = document.getElementById("jpCompartilhar");
    let cdi = null;
    let ultimo = null;

    const mostrarAviso = (t) => { aviso.textContent = t; aviso.hidden = !t; };

    if (typeof Indicadores !== "undefined") {
      Indicadores.cdi().then((c) => {
        if (!c) return;
        cdi = c;
        cdiInfo.textContent = "Comparando com o CDI de " + c.data + " (" + pct(c.valor) + " ao ano, Banco Central).";
      });
    }

    function linha(rotulo, valor) {
      const li = el("li", "cc-linha");
      li.appendChild(el("span", "", rotulo));
      li.appendChild(el("strong", "", valor));
      return li;
    }

    calcularBtn.addEventListener("click", () => {
      mostrarAviso("");
      const r = calcular({
        valorAvista: lerNumero(campoAvista.value),
        parcela: lerNumero(campoParcela.value),
        n: lerNumero(campoN.value),
        entrada: lerNumero(campoEntrada.value) || 0,
        primeiraNoAto: campoAto.checked,
        cdiAnualPct: cdi ? cdi.valor : 0,
      });
      if (r.erro) {
        bloco.hidden = true;
        ultimo = null;
        mostrarAviso(r.erro);
        return;
      }
      ultimo = r;
      bloco.hidden = false;
      bloco.dataset.nivel = r.semJuros || r.desconto ? "ok" : r.taxaMensalPct >= 5 ? "alto" : r.taxaMensalPct >= 2 ? "medio" : "baixo";
      taxaEl.textContent = r.semJuros ? "Sem juros" : pct(r.taxaMensalPct) + " ao mês";
      detalhes.textContent = "";
      if (!r.semJuros) detalhes.appendChild(linha("Taxa por ano", pct(r.taxaAnualPct)));
      detalhes.appendChild(linha("Você paga no total", brl(r.totalPago)));
      detalhes.appendChild(linha(r.jurosTotais >= 0 ? "De juros (a mais que à vista)" : "De desconto (a menos que à vista)", brl(Math.abs(r.jurosTotais)) + (r.semJuros ? "" : " (" + pct(Math.abs(r.aMaisPct)) + ")")));
      if (r.vezesCdi !== undefined && !r.semJuros) detalhes.appendChild(linha("Em relação ao CDI", r.vezesCdi.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "x o rendimento do CDI"));
      if (r.veredito) {
        veredito.hidden = false;
        veredito.dataset.id = r.veredito.id;
        veredito.textContent = r.veredito.rotulo;
        vereditoTexto.textContent = r.veredito.texto;
      } else {
        veredito.hidden = true;
        vereditoTexto.textContent = "Não consegui buscar o CDI agora, então a comparação com investimento não aparece. A taxa acima continua válida.";
      }
      bloco.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });

    document.querySelectorAll("[data-exemplo]").forEach((b) => {
      b.addEventListener("click", () => {
        const [v, p, n] = b.dataset.exemplo.split("|");
        campoAvista.value = v; campoParcela.value = p; campoN.value = n; campoEntrada.value = ""; campoAto.checked = false;
        calcularBtn.click();
      });
    });

    compartilhar.addEventListener("click", async () => {
      if (!ultimo) return;
      const texto = textoParaCompartilhar(ultimo);
      try {
        if (navigator.share) { await navigator.share({ text: texto }); return; }
        await navigator.clipboard.writeText(texto);
        compartilhar.textContent = "Texto copiado!";
        setTimeout(() => { compartilhar.textContent = "Compartilhar resultado"; }, 1800);
      } catch (e) {
        if (e && e.name === "AbortError") return;
        mostrarAviso("Não consegui compartilhar. Copie o resultado manualmente.");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", wire);
})(typeof window !== "undefined" ? window : globalThis);
