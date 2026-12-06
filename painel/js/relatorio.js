/* REGISTRO DA SESSÃO e exportação em CSV (para analisar depois, por exemplo com pandas). */
(function (HS) {
  "use strict";

  const CABECALHO = [
    "horario", "turbidez", "umidade_bruta", "umidade_pct", "limpa", "bomba",
    "condicao", "fonte", "bomba_s_acumulado", "litros_estimados_acumulado"
  ];

  function criar() {
    const linhas = [];

    return {
      adicionar(d, condicao, fonte, resumo, horario) {
        linhas.push([
          (horario || new Date()).toISOString(),
          d.turbidez,
          d.umidade,
          d.umidadePct.toFixed(1),
          d.limpa,
          d.bomba,
          condicao.id,
          fonte,
          resumo.segundosBomba.toFixed(1),
          resumo.litrosEstimados === null ? "" : resumo.litrosEstimados.toFixed(3)
        ]);
      },
      vazio: () => linhas.length === 0,
      limpar() { linhas.length = 0; },
      paraCsv() { return [CABECALHO, ...linhas].map((l) => l.join(",")).join("\n"); },

      /** Baixa o CSV pelo navegador (usa a página, por isso não roda no Node). */
      baixar() {
        const blob = new Blob([this.paraCsv()], { type: "text/csv" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "arena_hidrosmart_" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".csv";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    };
  }

  HS.relatorio = { criar };
})(window.HS = window.HS || {});
