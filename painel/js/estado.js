/*
  REGRAS DO PAINEL (sem acesso à tela): transformam uma leitura em estados.
  Por serem funções puras, são fáceis de testar (veja tests/run.js).
*/
(function (HS) {
  "use strict";

  const c = HS.config;
  const { limitar } = HS.util;

  /** Converte a leitura bruta do sensor (0-1023) em umidade de 0 a 100 %. */
  function umidadePct(bruto) {
    const faixa = c.UMID_SECO_BRUTO - c.UMID_MOLHADO_BRUTO;
    return limitar((100 * (c.UMID_SECO_BRUTO - bruto)) / faixa, 0, 100);
  }

  /** Valida e completa uma linha enviada pelo firmware. Devolve null se estiver quebrada. */
  function normalizar(dados) {
    if (!dados || typeof dados !== "object") return null;
    if (!Number.isFinite(dados.turbidez) || !Number.isFinite(dados.umidade)) return null;
    return {
      turbidez: dados.turbidez,
      umidade: dados.umidade,
      umidadePct: umidadePct(dados.umidade),
      limpa: typeof dados.limpa === "boolean" ? dados.limpa : dados.turbidez > c.LIMIAR_TURBIDEZ,
      bomba: dados.bomba === true
    };
  }

  /** Condição do campo. Prioridade: poça > irrigação > solo seco > campo apto. */
  function condicaoCampo(d) {
    if (d.umidadePct >= c.LIMITE_POCA_PCT) {
      return { id: "poca", titulo: "Risco de poça", detalhe: "O solo está saturado. Evite usar o campo até a água escoar." };
    }
    if (d.bomba) {
      return { id: "irriga", titulo: "Irrigação ativa", detalhe: "A bomba está usando a água de reúso para molhar o gramado." };
    }
    if (d.umidade > c.UMID_PRECISA_AGUA) {
      return { id: "seco", titulo: "Solo seco", detalhe: "O solo precisa de água. A bomba liga sozinha quando for a hora." };
    }
    return { id: "apto", titulo: "Campo apto", detalhe: "Umidade dentro da faixa segura." };
  }

  /** Para onde a calha está levando a água que sai do campo. */
  function destinoAgua(d) {
    return d.limpa ? { id: "reuso", rotulo: "Reúso" } : { id: "descarte", rotulo: "Descarte" };
  }

  const semDados = Object.freeze({
    id: "semdados",
    titulo: "Sem dados recentes",
    detalhe: "O painel parou de receber leituras. Confira o cabo USB e se o Serial Monitor da Arduino IDE está fechado."
  });

  HS.estado = { umidadePct, normalizar, condicaoCampo, destinoAgua, semDados };
})(window.HS = window.HS || {});
