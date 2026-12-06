#!/usr/bin/env python3
"""
Ponte Arduino -> painel (Python).

O que faz:
  1. Lê as linhas JSON que o Arduino manda pela USB (pyserial).
  2. Valida e PROCESSA cada leitura (função processar, abaixo).
  3. Serve o painel e os dados em http://localhost:8000 (o painel lê /dados).

Como usar (na raiz do projeto):
  pip install pyserial                  (só uma vez)
  python ponte/ponte.py --listar        mostra as portas (ex.: COM3, /dev/ttyACM0)
  python ponte/ponte.py --porta COM3    lê o Arduino de verdade
  python ponte/ponte.py --simular       testa sem Arduino

Depois abra http://localhost:8000 e clique em "Conectar Python".
Feche o Serial Monitor da Arduino IDE antes: só um programa usa a porta por vez.
"""
import argparse
import json
import math
import random
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PASTA_PAINEL = Path(__file__).resolve().parent.parent / "painel"

_trava = threading.Lock()
_ultima = None   # última leitura publicada (dict) ou None
_seq = 0         # contador: o painel usa para ignorar leituras repetidas


def processar(leitura):
    """
    >>> ONDE PROCESSAR OS DADOS <<<
    Recebe um dict já validado: {"turbidez": int, "umidade": int, "limpa": bool, "bomba": bool}
    e devolve o dict que vai para o painel. Hoje devolve igual.
    Ideias: média móvel para reduzir ruído, salvar em arquivo, calcular outro campo.
    Mantenha os quatro nomes de campo: o painel só entende eles.
    """
    return leitura


def validar(bruto):
    """Aceita só números em turbidez/umidade. Devolve o dict limpo ou None se a linha for lixo."""
    if not isinstance(bruto, dict):
        return None
    saida = {}
    for campo in ("turbidez", "umidade"):
        valor = bruto.get(campo)
        if isinstance(valor, bool) or not isinstance(valor, (int, float)) or not math.isfinite(valor):
            return None
        saida[campo] = valor
    for campo in ("limpa", "bomba"):
        if isinstance(bruto.get(campo), bool):
            saida[campo] = bruto[campo]
    return saida


def publicar(leitura):
    global _ultima, _seq
    with _trava:
        _seq += 1
        _ultima = {**leitura, "seq": _seq}


def ler_serial(porta, baud):
    import serial   # pip install pyserial

    while True:
        try:
            with serial.Serial(porta, baud, timeout=2) as s:
                print(f"Conectado a {porta} ({baud} baud)")
                time.sleep(2)   # o Arduino Uno reinicia quando a porta abre
                s.reset_input_buffer()
                while True:
                    linha = s.readline().decode("utf-8", errors="ignore").strip()
                    if not linha:
                        continue
                    try:
                        bruto = json.loads(linha)
                    except json.JSONDecodeError:
                        continue   # lixo do reinício ou linha quebrada
                    leitura = validar(bruto)
                    if leitura is not None:
                        publicar(processar(leitura))
        except serial.SerialException as erro:
            print(f"Porta {porta} indisponível ({erro}). Tentando de novo em 2 s...")
            time.sleep(2)


def simular():
    """Gera leituras de mentira no mesmo formato do Arduino (ciclo de 60 s)."""
    t, molhado, bomba = 0.0, 0.3, False
    while True:
        t += 0.5
        ciclo = t % 60
        turbidez = min(1023, max(0, 350 + 450 * (1 - math.exp(-ciclo / 12)) + random.uniform(-25, 25)))
        molhado = min(1, max(0, molhado + (0.03 if ciclo < 20 else -0.03) + (0.05 if bomba else 0)))
        bruto = 700 - 400 * molhado + random.uniform(-8, 8)
        if bruto > 600:
            bomba = True
        elif bruto < 520:
            bomba = False
        publicar(processar({"turbidez": round(turbidez), "umidade": round(bruto),
                            "limpa": turbidez > 575, "bomba": bomba}))
        time.sleep(0.5)


class Manipulador(SimpleHTTPRequestHandler):
    """Serve a pasta painel/ e o endereço /dados."""

    def do_GET(self):
        if self.path.split("?")[0] == "/dados":
            with _trava:
                corpo = None if _ultima is None else json.dumps(_ultima).encode("utf-8")
            if corpo is None:
                self.send_response(204)   # ainda não chegou nada do Arduino
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(corpo)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(corpo)
            return
        super().do_GET()

    def log_message(self, formato, *args):
        if not self.path.startswith("/dados"):   # não enche o terminal a cada 0,5 s
            super().log_message(formato, *args)


def main():
    ap = argparse.ArgumentParser(description="Ponte Arduino -> painel")
    ap.add_argument("--porta", help="porta serial do Arduino (ex.: COM3 ou /dev/ttyACM0)")
    ap.add_argument("--baud", type=int, default=9600, help="igual ao Serial.begin() do firmware (padrão 9600)")
    ap.add_argument("--simular", action="store_true", help="gera dados de mentira, sem Arduino")
    ap.add_argument("--listar", action="store_true", help="lista as portas seriais e sai")
    ap.add_argument("--http-porta", type=int, default=8000, help="porta do painel (padrão 8000)")
    args = ap.parse_args()

    if args.listar:
        from serial.tools import list_ports
        portas = list(list_ports.comports())
        for p in portas:
            print(f"{p.device}\t{p.description}")
        if not portas:
            print("Nenhuma porta encontrada. Confira o cabo (precisa ser de dados) e o driver.")
        return
    if not args.porta and not args.simular:
        ap.error("informe --porta COM3 (ou use --simular para testar sem Arduino)")

    alvo = simular if args.simular else partial(ler_serial, args.porta, args.baud)
    threading.Thread(target=alvo, daemon=True).start()

    servidor = ThreadingHTTPServer(("127.0.0.1", args.http_porta), partial(Manipulador, directory=str(PASTA_PAINEL)))
    print(f"Painel em http://localhost:{args.http_porta}  (Ctrl+C para parar)")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nEncerrado.")


if __name__ == "__main__":
    main()