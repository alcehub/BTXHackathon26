/*
  FONTE "PYTHON": lê os dados de um endereço local (ex.: /dados), servido pelo ponte/ponte.py.
  É uma alternativa à conexão USB direta do navegador (Web Serial).
  O formato é o mesmo do contrato: {"turbidez":..., "umidade":..., "limpa":..., "bomba":...}
  O Python também envia "seq", um contador: leituras repetidas são ignoradas.
*/
(function (HS) {
  "use strict";

  let temporizador = null;
  let geracao = 0; // invalida respostas atrasadas depois de parar()

  /** aoDados(obj) a cada leitura nova; aoStatus(true/false) quando a conexão com o Python muda. */
  function conectar({ url, intervaloMs, aoDados, aoStatus }) {
    parar();
    const minha = ++geracao;
    let emAndamento = false;
    let ultimoStatus = null;
    let ultimaSeq = null;

    const informar = (ok) => {
      if (ok !== ultimoStatus) {
        ultimoStatus = ok;
        aoStatus(ok);
      }
    };

    temporizador = setInterval(async () => {
      if (emAndamento) return;
      emAndamento = true;
      try {
        const resposta = await fetch(url, { cache: "no-store" });
        if (minha !== geracao) return;
        if (!resposta.ok) throw new Error("HTTP " + resposta.status);
        informar(true);
        if (resposta.status === 204) return; // o Python ainda não recebeu nada do Arduino
        const dados = await resposta.json();
        if (minha !== geracao) return;
        if (dados.seq !== undefined && dados.seq === ultimaSeq) return; // leitura repetida
        ultimaSeq = dados.seq;
        aoDados(dados);
      } catch (erro) {
        if (minha === geracao) informar(false);
      } finally {
        emAndamento = false;
      }
    }, intervaloMs);
  }

  function parar() {
    geracao += 1;
    clearInterval(temporizador);
    temporizador = null;
  }

  HS.http = { conectar, parar };
})((window.HS = window.HS || {}));
