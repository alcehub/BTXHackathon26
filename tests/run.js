/*
  Testes das regras do painel, sem dependências.
  Rodar na raiz do projeto:  node tests/run.js
*/
const assert = require("node:assert/strict");
const path = require("node:path");

globalThis.window = globalThis;   // os módulos se registram em window.HS
const pasta = path.join(__dirname, "..", "painel", "js");
["util", "config", "estado", "metricas", "relatorio", "serial"].forEach((nome) => require(path.join(pasta, nome + ".js")));
const HS = globalThis.HS;

let total = 0;
function teste(nome, fn) {
  try { fn(); total += 1; console.log("  ok   " + nome); }
  catch (e) { console.log("  FALHOU  " + nome + "\n         " + e.message); process.exitCode = 1; }
}
const leitura = (extra) => HS.estado.normalizar({ turbidez: 800, umidade: 560, limpa: true, bomba: false, ...extra });

console.log("util");
teste("formatarDuracao", () => {
  assert.equal(HS.util.formatarDuracao(5), "5 s");
  assert.equal(HS.util.formatarDuracao(65), "1 min 05 s");
  assert.equal(HS.util.formatarDuracao(3700), "1 h 01 min");
  assert.equal(HS.util.formatarDuracao(-3), "0 s");
});

console.log("estado");
teste("umidadePct converte a escala do sensor", () => {
  assert.equal(HS.estado.umidadePct(700), 0);
  assert.equal(HS.estado.umidadePct(300), 100);
  assert.equal(HS.estado.umidadePct(600), 25);
  assert.equal(HS.estado.umidadePct(520), 45);
  assert.equal(HS.estado.umidadePct(900), 0);   // fora da escala é limitado
});
teste("normalizar rejeita linhas quebradas", () => {
  assert.equal(HS.estado.normalizar(null), null);
  assert.equal(HS.estado.normalizar(5), null);
  assert.equal(HS.estado.normalizar({}), null);
  assert.equal(HS.estado.normalizar({ turbidez: "800", umidade: 500 }), null);
  assert.equal(HS.estado.normalizar({ turbidez: 800, umidade: null }), null);
});
teste("normalizar completa 'limpa' pelo limiar quando o firmware não envia", () => {
  assert.equal(HS.estado.normalizar({ turbidez: 700, umidade: 500 }).limpa, true);
  assert.equal(HS.estado.normalizar({ turbidez: 400, umidade: 500 }).limpa, false);
});
teste("bomba só é verdadeira se for exatamente true", () => {
  assert.equal(HS.estado.normalizar({ turbidez: 1, umidade: 1, bomba: "true" }).bomba, false);
  assert.equal(HS.estado.normalizar({ turbidez: 1, umidade: 1, bomba: true }).bomba, true);
});
teste("campo apto na faixa segura", () => assert.equal(HS.estado.condicaoCampo(leitura()).id, "apto"));
teste("solo seco, mesmo com a bomba desligada (pausa)", () => {
  assert.equal(HS.estado.condicaoCampo(leitura({ umidade: 690 })).id, "seco");
});
teste("limite do solo seco igual ao do firmware (600 ok, 601 seco)", () => {
  assert.equal(HS.estado.condicaoCampo(leitura({ umidade: 600 })).id, "apto");
  assert.equal(HS.estado.condicaoCampo(leitura({ umidade: 601 })).id, "seco");
});
teste("irrigação ativa tem prioridade sobre solo seco", () => {
  assert.equal(HS.estado.condicaoCampo(leitura({ umidade: 650, bomba: true })).id, "irriga");
});
teste("risco de poça tem prioridade sobre tudo", () => {
  assert.equal(HS.estado.condicaoCampo(leitura({ umidade: 340, bomba: true })).id, "poca");
});
teste("água suja não muda a condição do campo, só o destino", () => {
  const d = leitura({ turbidez: 300, limpa: false });
  assert.equal(HS.estado.condicaoCampo(d).id, "apto");
  assert.equal(HS.estado.destinoAgua(d).id, "descarte");
  assert.equal(HS.estado.destinoAgua(leitura()).id, "reuso");
});

console.log("metricas");
teste("acumula tempo de bomba e litros estimados", () => {
  const m = HS.metricas.criar({ vazaoMlPorS: 10 });
  m.registrar(leitura({ bomba: false }), 0);
  m.registrar(leitura({ bomba: true }), 500);
  m.registrar(leitura({ bomba: true }), 1000);
  m.registrar(leitura({ bomba: false }), 1500);
  const r = m.resumo();
  assert.equal(r.segundosBomba, 1);        // dois passos de 0,5 s com a bomba ligada
  assert.equal(r.litrosEstimados, 0.01);   // 1 s x 10 mL/s = 10 mL
  assert.equal(r.segundosTotal, 1.5);
});
teste("sem vazão calibrada, litros ficam nulos (não inventa número)", () => {
  const m = HS.metricas.criar({ vazaoMlPorS: 0 });
  m.registrar(leitura({ bomba: true }), 0);
  m.registrar(leitura({ bomba: true }), 500);
  assert.equal(m.resumo().litrosEstimados, null);
});
teste("conta descartes a cada vez que a água passa a ser suja", () => {
  const m = HS.metricas.criar();
  const suja = leitura({ turbidez: 300, limpa: false });
  [leitura(), suja, suja, leitura(), suja].forEach((d, i) => m.registrar(d, i * 500));
  assert.equal(m.resumo().descartes, 2);
});
teste("percentual na faixa segura", () => {
  const m = HS.metricas.criar();
  m.registrar(leitura({ umidade: 560 }), 0);
  m.registrar(leitura({ umidade: 560 }), 500);   // faixa segura
  m.registrar(leitura({ umidade: 690 }), 1000);  // seco
  assert.equal(m.resumo().percentualFaixaSegura, 50);
});
teste("ignora saltos grandes de tempo", () => {
  const m = HS.metricas.criar();
  m.registrar(leitura({ bomba: true }), 0);
  m.registrar(leitura({ bomba: true }), 60000);   // 1 min sem leitura
  assert.equal(m.resumo().segundosBomba, 2);       // limitado a 2 s
});
teste("sem dados ainda, percentual é nulo", () => assert.equal(HS.metricas.criar().resumo().percentualFaixaSegura, null));

console.log("relatorio");
teste("gera CSV com cabeçalho e linhas", () => {
  const r = HS.relatorio.criar();
  const m = HS.metricas.criar({ vazaoMlPorS: 10 });
  const d = leitura({ bomba: true });
  m.registrar(d, 0);
  r.adicionar(d, HS.estado.condicaoCampo(d), "sim", m.resumo(), new Date("2026-12-06T12:00:00Z"));
  const linhas = r.paraCsv().split("\n");
  assert.equal(linhas.length, 2);
  assert.match(linhas[0], /^horario,turbidez,umidade_bruta/);
  assert.match(linhas[1], /^2026-12-06T12:00:00.000Z,800,560,/);
  assert.match(linhas[1], /,irriga,sim,/);
  assert.equal(r.vazio(), false);
  r.limpar();
  assert.equal(r.vazio(), true);
});

console.log("serial");
teste("junta pedaços de texto e entrega só linhas completas", () => {
  const recebidas = [];
  const empurrar = HS.serial.criarBufferDeLinhas((l) => recebidas.push(l));
  empurrar('{"a":1}\n{"b"');
  assert.deepEqual(recebidas, ['{"a":1}']);
  empurrar(':2}\r\n\n');
  assert.deepEqual(recebidas, ['{"a":1}', '{"b":2}']);
});
teste("analisarLinha devolve null para lixo (ex.: reinício do Arduino)", () => {
  assert.deepEqual(HS.serial.analisarLinha('{"turbidez":800}'), { turbidez: 800 });
  assert.equal(HS.serial.analisarLinha("ÿþ lixo"), null);
});

console.log("\n" + total + " testes passaram" + (process.exitCode ? " (houve falhas)" : ""));
