/* COMUNICAÇÃO USB com o Arduino pela Web Serial API (Chrome ou Edge). Sem servidor e sem internet. */
(function (HS) {
  "use strict";

  let porta = null;
  let leitor = null;
  let fimDoPipe = null;

  const suportado = () => "serial" in navigator;

  /** A serial entrega pedaços de texto, não linhas inteiras. Junta os pedaços e avisa a cada linha completa. */
  function criarBufferDeLinhas(aoReceberLinha) {
    let resto = "";
    return function empurrar(trecho) {
      resto += trecho;
      const linhas = resto.split("\n");
      resto = linhas.pop();   // guarda a linha incompleta para o próximo pedaço
      linhas.forEach((l) => {
        const limpa = l.trim();
        if (limpa) aoReceberLinha(limpa);
      });
    };
  }

  /** Interpreta uma linha JSON do firmware. Devolve null se estiver quebrada. */
  function analisarLinha(linha) {
    try { return JSON.parse(linha); } catch (e) { return null; }
  }

  async function desconectar() {
    try { if (leitor) await leitor.cancel(); } catch (e) { /* já fechado */ }
    try { if (fimDoPipe) await fimDoPipe; } catch (e) { /* já fechado */ }
    try { if (porta) await porta.close(); } catch (e) { /* já fechada */ }
    leitor = porta = fimDoPipe = null;
  }

  /** Pede a porta ao usuário e lê até desconectar. Lança erro se não conseguir abrir (NotFoundError = cancelou). */
  async function conectar({ baud, aoConectar, aoLinha }) {
    porta = await navigator.serial.requestPort();
    try {
      await porta.open({ baudRate: baud });   // o Arduino Uno reinicia ao abrir a porta (normal)
    } catch (erro) {
      porta = null;
      throw erro;
    }
    aoConectar();
    const decodificador = new TextDecoderStream();
    fimDoPipe = porta.readable.pipeTo(decodificador.writable).catch(() => {});
    leitor = decodificador.readable.getReader();
    const empurrar = criarBufferDeLinhas(aoLinha);
    try {
      while (true) {
        const { value, done } = await leitor.read();
        if (done) break;
        empurrar(value);
      }
    } finally {
      await desconectar();
    }
  }

  /** Pede para parar de ler; o conectar() termina sozinho. */
  function parar() {
    if (leitor) leitor.cancel().catch(() => {});
  }

  HS.serial = { suportado, criarBufferDeLinhas, analisarLinha, conectar, parar };
})(window.HS = window.HS || {});
