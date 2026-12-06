/* CONVERSOR DE ESCALA: da água usada na bancada para a chuva equivalente em um campo real. */
(function (HS) {
  "use strict";

  /** litros na bancada / área da caixa = mm de chuva; mm x área do campo = litros de chuva sobre o campo. */
  function calcular(litrosBancada, areaCaixaM2, areaCampoM2) {
    if (!(litrosBancada >= 0 && areaCaixaM2 > 0 && areaCampoM2 > 0)) return null;
    const mm = litrosBancada / areaCaixaM2;
    return { mm, litrosCampo: mm * areaCampoM2 };
  }

  HS.escala = { calcular };
})(window.HS = window.HS || {});
