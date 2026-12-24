// Indicadores de mercado em tempo real (Banco Central, API SGS), com cache no navegador.
//
// A chamada vai direto do navegador para api.bcb.gov.br (CORS liberado, API pública) e NÃO envia nada
// que o visitante preencheu. Se a API falhar ou demorar mais de 5 s, devolve o último valor guardado
// (mesmo vencido) ou `null` — e quem chamou segue com o valor padrão que já está no HTML da página.
//
// Séries SGS: 4389 = CDI anualizado (% a.a.). Para somar outro indicador, inclua em SERIES com uma
// faixa plausível (min/max) — valor fora da faixa é descartado como dado corrompido.
const Indicadores = (() => {
  const CACHE_MS = 12 * 60 * 60 * 1000; // o CDI muda no máximo 1x por dia útil
  const TIMEOUT_MS = 5000;
  const SERIES = {
    cdi: { codigo: 4389, min: 0.5, max: 60 },
  };

  function lerCache(chave) {
    try {
      const o = JSON.parse(localStorage.getItem(chave));
      return o && typeof o.valor === "number" && typeof o.em === "number" ? o : null;
    } catch (e) {
      return null; // storage bloqueado/vazio: segue sem cache
    }
  }

  function gravarCache(chave, obj) {
    try {
      localStorage.setItem(chave, JSON.stringify(obj));
    } catch (e) {
      /* sem storage: tudo bem */
    }
  }

  async function buscar(nome) {
    const serie = SERIES[nome];
    const chave = "indicador:" + nome;
    const cache = lerCache(chave);
    if (cache && Date.now() - cache.em < CACHE_MS) return cache;

    const controle = new AbortController();
    const timer = setTimeout(() => controle.abort(), TIMEOUT_MS);
    try {
      const url = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie.codigo}/dados/ultimos/1?formato=json`;
      const resposta = await fetch(url, { signal: controle.signal });
      if (!resposta.ok) throw new Error("HTTP " + resposta.status);
      const [ponto] = await resposta.json();
      const valor = parseFloat(ponto && ponto.valor);
      if (!(valor >= serie.min && valor <= serie.max)) throw new Error("valor fora da faixa");
      const obj = { valor, data: String(ponto.data), em: Date.now() };
      gravarCache(chave, obj);
      return obj;
    } catch (e) {
      return cache || null; // cache vencido ainda é melhor que nenhum valor
    } finally {
      clearTimeout(timer);
    }
  }

  return { cdi: () => buscar("cdi") };
})();
