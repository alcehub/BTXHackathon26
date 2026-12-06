/*
  MÉTRICAS DA SESSÃO: acumulam tempo de bomba, litros estimados, descartes e tempo na faixa segura.
  Os litros são ESTIMADOS (tempo de bomba x vazão medida), não medidos por hidrômetro.
*/
(function (HS) {
  "use strict";

  const c = HS.config;
  const PASSO_MAXIMO_S = 2;   // ignora saltos grandes (aba em segundo plano, cabo desconectado)

  function naFaixaSegura(d) {
    return d.umidade <= c.UMID_PRECISA_AGUA && d.umidadePct < c.LIMITE_POCA_PCT;
  }

  /** opcoes.vazaoMlPorS permite testar com uma vazão diferente da configurada. */
  function criar(opcoes) {
    const vazaoMlPorS = opcoes && typeof opcoes.vazaoMlPorS === "number" ? opcoes.vazaoMlPorS : c.VAZAO_BOMBA_ML_S;
    let instanteAnterior = null;
    let limpaAnterior = null;
    let segundosTotal = 0;
    let segundosBomba = 0;
    let segundosFaixaSegura = 0;
    let descartes = 0;

    /** d = leitura normalizada; instanteMs = Date.now() do momento em que chegou. */
    function registrar(d, instanteMs) {
      if (instanteAnterior !== null) {
        const passo = Math.min(Math.max((instanteMs - instanteAnterior) / 1000, 0), PASSO_MAXIMO_S);
        segundosTotal += passo;
        if (d.bomba) segundosBomba += passo;
        if (naFaixaSegura(d)) segundosFaixaSegura += passo;
      }
      if (!d.limpa && limpaAnterior !== false) descartes += 1;   // conta cada vez que passa a descartar
      limpaAnterior = d.limpa;
      instanteAnterior = instanteMs;
    }

    function resumo() {
      return {
        segundosTotal,
        segundosBomba,
        descartes,
        litrosEstimados: vazaoMlPorS > 0 ? (segundosBomba * vazaoMlPorS) / 1000 : null,
        percentualFaixaSegura: segundosTotal > 0 ? (100 * segundosFaixaSegura) / segundosTotal : null
      };
    }

    return { registrar, resumo };
  }

  HS.metricas = { criar };
})(window.HS = window.HS || {});
