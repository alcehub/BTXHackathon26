/* Funções pequenas e puras usadas por vários módulos. */
(function (HS) {
  "use strict";

  const limitar = (valor, minimo, maximo) => Math.min(maximo, Math.max(minimo, valor));

  /** 5 -> "5 s"; 65 -> "1 min 05 s"; 3700 -> "1 h 01 min" */
  function formatarDuracao(segundos) {
    const total = Math.max(0, Math.round(segundos));
    const dois = (n) => String(n).padStart(2, "0");
    if (total < 60) return total + " s";
    if (total < 3600) return Math.floor(total / 60) + " min " + dois(total % 60) + " s";
    return Math.floor(total / 3600) + " h " + dois(Math.floor((total % 3600) / 60)) + " min";
  }

  HS.util = { limitar, formatarDuracao };
})(window.HS = window.HS || {});
