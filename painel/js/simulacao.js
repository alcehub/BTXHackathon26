/*
  SIMULAÇÃO (plano B da demo): gera leituras fictícias no mesmo formato do firmware.
  Ciclo de 60 s: 20 s de "chuva" (a água começa suja e vai ficando limpa), depois o solo seca,
  a bomba liga e o painel passa por seco, irrigação, faixa segura e risco de poça.
*/
(function (HS) {
  "use strict";

  const c = HS.config;
  const { limitar } = HS.util;
  const aleatorio = (a, b) => a + Math.random() * (b - a);
  let temporizador = null;

  function iniciar(aoReceberDados) {
    parar();
    let t = 0;
    let molhado = 0.3;
    let bomba = false;
    temporizador = setInterval(() => {
      t += 0.5;
      const ciclo = t % 60;
      const turbidez = limitar(350 + 450 * (1 - Math.exp(-ciclo / 12)) + aleatorio(-25, 25), 0, 1023);
      molhado = limitar(molhado + (ciclo < 20 ? 0.03 : -0.03) + (bomba ? 0.05 : 0), 0, 1);
      const bruto = c.UMID_SECO_BRUTO - (c.UMID_SECO_BRUTO - c.UMID_MOLHADO_BRUTO) * molhado + aleatorio(-8, 8);
      if (bruto > c.UMID_PRECISA_AGUA) bomba = true;
      else if (bruto < c.UMID_OK_ABAIXO) bomba = false;   // histerese, como no firmware
      aoReceberDados({
        turbidez: Math.round(turbidez),
        umidade: Math.round(bruto),
        limpa: turbidez > c.LIMIAR_TURBIDEZ,
        bomba
      });
    }, 500);
  }

  function parar() {
    clearInterval(temporizador);
    temporizador = null;
  }

  HS.simulacao = { iniciar, parar };
})(window.HS = window.HS || {});
