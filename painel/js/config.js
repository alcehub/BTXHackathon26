/*
  CONFIGURAÇÃO E CALIBRAÇÃO
  É o único arquivo que precisa ser editado ao calibrar a maquete.
  Escala do Arduino Uno: leituras de 0 a 1023.
*/
(function (HS) {
  "use strict";

  HS.config = Object.freeze({
    // --- Comunicação ---
    BAUD: 9600, // tem que ser igual ao Serial.begin() do firmware
    SEM_DADOS_MS: 3000, // sem leitura por mais que isso = "USB sem dados"
    HTTP_URL: "/dados", // endereço servido pelo ponte/ponte.py (botão "Conectar Python")
    HTTP_INTERVALO_MS: 500,

    // --- Gráficos ---
    MAX_PONTOS: 60, // 60 pontos x 0,5 s = 30 s de histórico

    // --- Turbidez (alto = água limpa) ---
    // Ponto médio entre TURBIDEZ_SUJA (520) e TURBIDEZ_LIMPA (630) do firmware.
    // Usado só no gráfico e na simulação: na maquete quem decide é o firmware.
    LIMIAR_TURBIDEZ: 575,

    // --- Umidade do solo (alto = solo seco) ---
    UMID_SECO_BRUTO: 850, // leitura com o sensor seco, no ar
    UMID_MOLHADO_BRUTO: 350, // leitura com o sensor dentro da água
    UMID_PRECISA_AGUA: 700, // IGUAL a UMID_SECO_ACIMA do firmware: acima disso o solo está seco
    UMID_OK_ABAIXO: 500, // IGUAL a UMID_OK_ABAIXO do firmware: abaixo disso a bomba desliga
    LIMITE_POCA_PCT: 85, // % de umidade a partir da qual aparece "Risco de poça"

    // --- Irrigação ---
    // Meça uma vez: encha um copo medidor com a bomba ligada por 10 s e divida os mL por 10.
    // 0 = ainda não calibrada (o painel mostra "–" em vez de inventar litros).
    VAZAO_BOMBA_ML_S: 0,

    // --- Conversor de escala (valores iniciais dos campos) ---
    LITROS_BANCADA: 1,
    AREA_CAIXA_M2: 0.06, // MEDIR a caixa-campo real
    AREA_CAMPO_M2: 7140, // 105 m x 68 m (campo profissional); para campo de base, usar a medida real
  });
})((window.HS = window.HS || {}));
