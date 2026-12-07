/* GRÁFICOS (Chart.js local em lib/chart.min.js). Se a biblioteca faltar, o painel continua sem os gráficos. */
(function (HS) {
  "use strict";

  const c = HS.config;
  let graficoTurbidez = null;
  let graficoUmidade = null;

  function linha(rotulo, cor, tracejada) {
    return {
      label: rotulo,
      data: [],
      borderColor: cor,
      borderWidth: tracejada ? 1.5 : 2,
      borderDash: tracejada ? [6, 4] : [],
      tension: tracejada ? 0 : 0.25,
    };
  }

  function empurrar(grafico, valores, rotulo) {
    grafico.data.labels.push(rotulo);
    valores.forEach((v, i) => grafico.data.datasets[i].data.push(v));
    if (grafico.data.labels.length > c.MAX_PONTOS) {
      grafico.data.labels.shift();
      grafico.data.datasets.forEach((s) => s.data.shift());
    }
    grafico.update("none"); // sem animação: atualização leve a cada 0,5 s
  }

  /** Devolve false se o Chart.js não foi carregado. */
  function criar(canvasTurbidez, canvasUmidade) {
    if (typeof Chart === "undefined") return false;

    const css = getComputedStyle(document.documentElement);
    const cor = (nome) => css.getPropertyValue(nome).trim();
    Chart.defaults.color = cor("--mut");
    Chart.defaults.borderColor = cor("--bd");
    Chart.defaults.animation = false;

    const base = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom", labels: { boxWidth: 14 } } },
      elements: { point: { radius: 0 } },
    };
    const pctLiga = HS.estado.umidadePct(c.UMID_PRECISA_AGUA); // abaixo disso a bomba liga
    const pctDesliga = HS.estado.umidadePct(c.UMID_OK_ABAIXO); // acima disso a bomba desliga

    graficoTurbidez = new Chart(canvasTurbidez, {
      type: "line",
      options: {
        ...base,
        scales: { x: { display: false }, y: { min: 0, max: 1023 } },
      },
      data: {
        labels: [],
        datasets: [
          linha("Umidade", cor("--preto")),
          linha(
            "Liga a bomba (" + pctLiga.toFixed(0) + "%)",
            cor("--laranja"),
            true,
          ),
          linha(
            "Desliga a bomba (" + pctDesliga.toFixed(0) + "%)",
            cor("--cinza-texto"),
            true,
          ),
        ],
      },
    });
    graficoUmidade = new Chart(canvasUmidade, {
      type: "line",
      options: {
        ...base,
        scales: { x: { display: false }, y: { min: 0, max: 100 } },
      },
      data: {
        labels: [],
        datasets: [
          linha("Umidade", cor("--apto")),
          linha(
            "Liga a bomba (" + pctLiga.toFixed(0) + "%)",
            cor("--seco"),
            true,
          ),
          linha(
            "Desliga a bomba (" + pctDesliga.toFixed(0) + "%)",
            cor("--irriga"),
            true,
          ),
        ],
      },
    });
    return true;
  }

  function adicionar(d, rotuloHora) {
    if (!graficoTurbidez) return;
    empurrar(graficoTurbidez, [d.turbidez, c.LIMIAR_TURBIDEZ], rotuloHora);
    empurrar(
      graficoUmidade,
      [
        d.umidadePct,
        HS.estado.umidadePct(c.UMID_PRECISA_AGUA),
        HS.estado.umidadePct(c.UMID_OK_ABAIXO),
      ],
      rotuloHora,
    );
  }

  function limpar() {
    [graficoTurbidez, graficoUmidade].forEach((g) => {
      if (!g) return;
      g.data.labels.length = 0;
      g.data.datasets.forEach((s) => {
        s.data.length = 0;
      });
      g.update("none");
    });
  }

  HS.graficos = { criar, adicionar, limpar };
})((window.HS = window.HS || {}));
