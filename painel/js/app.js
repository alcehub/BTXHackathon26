/* APLICAÇÃO: liga as fontes de dados (USB, Python ou simulação) às regras, às métricas e à tela. */
(function (HS) {
  "use strict";

  const c = HS.config;
  const $ = (id) => document.getElementById(id);

  let fonte = "nenhuma"; // "nenhuma" | "usb" | "http" | "sim"
  let ultimoDadoMs = 0;
  let metricas = HS.metricas.criar();
  const relatorio = HS.relatorio.criar();
  let graficosAtivos = false;

  /* ---------- Utilidades de tela ---------- */

  function mostrarAviso(mensagem) {
    const aviso = $("aviso");
    aviso.textContent = mensagem;
    aviso.hidden = !mensagem;
  }

  /** Mostra um valor com unidade pequena ao lado, sem usar innerHTML. */
  function definirValor(elemento, texto, unidade) {
    elemento.textContent = texto;
    if (unidade) {
      const pequeno = document.createElement("small");
      pequeno.textContent = " " + unidade;
      elemento.appendChild(pequeno);
    }
  }

  function mostrarCondicao(condicao) {
    $("status").className = condicao.id;
    $("st-titulo").textContent = condicao.titulo;
    $("st-sub").textContent = condicao.detalhe;
  }

  function atualizarEtiquetaDeConexao() {
    const mapa = {
      nenhuma: ["Sem conexão", ""],
      usb: ["USB conectada", "usb"],
      http: ["Python conectado", "usb"],
      sim: ["Simulando", "sim"],
      semdados: ["Sem dados", "erro"],
    };
    const chave =
      (fonte === "usb" || fonte === "http") &&
      Date.now() - ultimoDadoMs > c.SEM_DADOS_MS
        ? "semdados"
        : fonte;
    const pill = $("pill");
    pill.textContent = mapa[chave][0];
    pill.className = "pill " + mapa[chave][1];
    return chave;
  }

  /* ---------- Atualização a cada leitura ---------- */

  function atualizarLeituras(d, condicao) {
    mostrarCondicao(condicao);
    const agua = HS.estado.destinoAgua(d);
    $("st-agua").textContent = agua.rotulo;
    $("v-tanque").textContent = agua.rotulo;
    $("v-bomba").textContent = d.bomba ? "Ligada" : "Desligada";
    definirValor($("v-umid"), d.umidadePct.toFixed(0), "%");
    definirValor($("v-turb"), String(d.turbidez), d.limpa ? "limpa" : "turva");
  }

  function atualizarMetricas() {
    const r = metricas.resumo();
    if (r.litrosEstimados === null) {
      definirValor($("m-litros"), "–");
      $("m-litros-nota").textContent =
        "Meça a vazão da bomba e preencha VAZAO_BOMBA_ML_S em js/config.js.";
    } else {
      definirValor($("m-litros"), r.litrosEstimados.toFixed(2), "L");
      $("m-litros-nota").textContent =
        "Tempo de bomba ligada × vazão medida (estimativa).";
    }
    definirValor($("m-bomba"), HS.util.formatarDuracao(r.segundosBomba));
    definirValor($("m-descartes"), String(r.descartes));
    if (r.percentualFaixaSegura === null) definirValor($("m-faixa"), "–");
    else definirValor($("m-faixa"), r.percentualFaixaSegura.toFixed(0), "%");
  }

  /** Ponto de entrada de TODA leitura, venha da USB, do Python ou da simulação. */
  function receberDados(brutos) {
    const d = HS.estado.normalizar(brutos);
    if (!d) return; // linha quebrada: ignora
    ultimoDadoMs = Date.now();
    const condicao = HS.estado.condicaoCampo(d);
    metricas.registrar(d, ultimoDadoMs);
    atualizarLeituras(d, condicao);
    atualizarMetricas();
    if (graficosAtivos)
      HS.graficos.adicionar(d, new Date().toLocaleTimeString("pt-BR"));
    relatorio.adicionar(d, condicao, fonte, metricas.resumo());
  }

  /* ---------- Fontes de dados ---------- */

  function pararFontes() {
    HS.simulacao.parar();
    HS.serial.parar();
    HS.http.parar();
    fonte = "nenhuma";
  }

  async function conectarUsb() {
    mostrarAviso("");
    if (!HS.serial.suportado()) {
      mostrarAviso(
        "Este navegador não tem Web Serial. Use o Chrome ou o Edge no notebook.",
      );
      return;
    }
    pararFontes();
    try {
      await HS.serial.conectar({
        baud: c.BAUD,
        aoConectar: () => {
          fonte = "usb";
          ultimoDadoMs = Date.now();
          atualizarEtiquetaDeConexao();
        },
        aoLinha: (linha) => {
          const dados = HS.serial.analisarLinha(linha);
          if (dados) receberDados(dados);
        },
      });
    } catch (erro) {
      if (erro.name !== "NotFoundError") {
        // NotFoundError = a pessoa fechou a janela de escolha
        mostrarAviso(
          "Não consegui conectar: " +
            erro.message +
            ". Feche o Serial Monitor da Arduino IDE e tente de novo.",
        );
      }
    } finally {
      if (fonte === "usb") fonte = "nenhuma";
      atualizarEtiquetaDeConexao();
    }
  }

  function conectarHttp() {
    mostrarAviso("");
    pararFontes();
    fonte = "http";
    ultimoDadoMs = Date.now();
    atualizarEtiquetaDeConexao();
    HS.http.conectar({
      url: c.HTTP_URL,
      intervaloMs: c.HTTP_INTERVALO_MS,
      aoDados: receberDados,
      aoStatus: (ok) => {
        mostrarAviso(
          ok
            ? ""
            : "Não consegui falar com o Python. Confira se o ponte.py está rodando e se o painel foi aberto por http://localhost:8000.",
        );
        if (!ok) ultimoDadoMs = 0; // mostra "Sem dados" na hora
      },
    });
  }

  function iniciarSimulacao() {
    mostrarAviso("");
    pararFontes();
    fonte = "sim";
    ultimoDadoMs = Date.now();
    atualizarEtiquetaDeConexao();
    HS.simulacao.iniciar(receberDados);
  }

  function zerarSessao() {
    metricas = HS.metricas.criar();
    relatorio.limpar();
    HS.graficos.limpar();
    atualizarMetricas();
  }

  /* ---------- Conversor de escala ---------- */

  function atualizarEscala() {
    const r = HS.escala.calcular(
      parseFloat($("in-litros").value),
      parseFloat($("in-area-b").value),
      parseFloat($("in-area-c").value),
    );
    const saida = $("res-escala");
    saida.textContent = "";
    if (!r) {
      saida.textContent = "Preencha os três valores.";
      return;
    }
    const numero = (n, casas) =>
      n.toLocaleString("pt-BR", { maximumFractionDigits: casas });
    const negrito = (texto) => {
      const b = document.createElement("b");
      b.textContent = texto;
      return b;
    };
    saida.append(
      numero(parseFloat($("in-litros").value), 2) +
        " L na bancada equivalem a ",
      negrito(numero(r.mm, 1) + " mm"),
      " de chuva, ou ",
      negrito(numero(r.litrosCampo, 0) + " litros"),
      " de chuva sobre o campo.",
    );
  }

  /* ---------- Início ---------- */

  function iniciar() {
    $("in-litros").value = c.LITROS_BANCADA;
    $("in-area-b").value = c.AREA_CAIXA_M2;
    $("in-area-c").value = c.AREA_CAMPO_M2;
    ["in-litros", "in-area-b", "in-area-c"].forEach((id) =>
      $(id).addEventListener("input", atualizarEscala),
    );
    atualizarEscala();

    $("btn-usb").addEventListener("click", conectarUsb);
    $("btn-http").addEventListener("click", conectarHttp);
    $("btn-sim").addEventListener("click", iniciarSimulacao);
    $("btn-parar").addEventListener("click", () => {
      pararFontes();
      atualizarEtiquetaDeConexao();
    });
    $("btn-zerar").addEventListener("click", zerarSessao);
    $("btn-csv").addEventListener("click", () => {
      if (relatorio.vazio()) {
        mostrarAviso("Ainda não há dados para baixar.");
        return;
      }
      mostrarAviso("");
      relatorio.baixar();
    });

    graficosAtivos = HS.graficos.criar($("g-turb"), $("g-umid"));
    if (!graficosAtivos) {
      mostrarAviso(
        "Arquivo lib/chart.min.js não encontrado. Os gráficos ficam desligados; o resto funciona.",
      );
    }
    atualizarMetricas();

    // A cada segundo: atualiza a etiqueta e avisa se a fonte parou de enviar.
    setInterval(() => {
      if (atualizarEtiquetaDeConexao() === "semdados")
        mostrarCondicao(HS.estado.semDados);
    }, 1000);
  }

  HS.app = { receberDados }; // exposto para testes e depuração
  iniciar();
})((window.HS = window.HS || {}));
