// Teste do sensor de umidade do solo, enviando no formato que o painel entende.
// Turbidez e bomba ainda são valores fixos: troquem quando ligarem esses componentes.

const int pinoSolo = A1;
const int numAmostras = 20;

void setup() {
  Serial.begin(9600);
  pinMode(pinoSolo, INPUT);
}

int lerMediaSolo() {
  long soma = 0;
  for (int i = 0; i < numAmostras; i++) {
    soma += analogRead(pinoSolo);
    delay(5);
  }
  return (int)(soma / numAmostras);
}

// Não mexer: é o formato que o painel entende (uma linha por leitura).
void enviarParaPainel(int turbidez, int umidade, bool limpa, bool bomba) {
  Serial.print(F("{\"turbidez\":"));
  Serial.print(turbidez);
  Serial.print(F(",\"umidade\":"));
  Serial.print(umidade);
  Serial.print(F(",\"limpa\":"));
  Serial.print(limpa ? F("true") : F("false"));
  Serial.print(F(",\"bomba\":"));
  Serial.print(bomba ? F("true") : F("false"));
  Serial.println(F("}"));
}

void loop() {
  int umidade = lerMediaSolo();   // leitura bruta 0 a 1023 (alto = seco)

  int turbidez = 800;     // TODO: trocar pela leitura do LDR quando ligar o turbidímetro
  bool limpa = true;      // TODO: decidir pela turbidez
  bool bomba = false;     // TODO: refletir o estado real da bomba

  enviarParaPainel(turbidez, umidade, limpa, bomba);
  delay(500);
}