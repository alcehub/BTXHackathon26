const int pinoSolo = A1;
const int numAmostras = 20;

// Ajuste estes valores ADC (0 a 1023) apos medir o solo seco e o solo umido
int valorSeco = 850;   // Leitura aproximada no ar ou terra bem seca
int valorUmido = 350;  // Leitura aproximada na terra molhada

void setup() {
  Serial.begin(9600);
  pinMode(pinoSolo, INPUT);
  Serial.println("Leitura do sensor de umidade do solo iniciada.");
}

int lerMediaSolo() {
  long soma = 0;
  for (int i = 0; i < numAmostras; i++) {
    soma += analogRead(pinoSolo);
    delay(5);
  }
  return (int)(soma / numAmostras);
}

void loop() {
  int leitura = lerMediaSolo();
  float tensao = leitura * (5.0 / 1023.0);

  // Converte a faixa calibrada para 0% - 100% de umidade
  long umidadeBruta = map(leitura, valorSeco, valorUmido, 0, 100);
  int umidadePct = constrain((int)umidadeBruta, 0, 100);

  Serial.print("ADC: ");
  Serial.print(leitura);
  Serial.print(" | Tensao: ");
  Serial.print(tensao, 2);
  Serial.print(" V | Umidade: ");
  Serial.print(umidadePct);
  Serial.print("% | Estado: ");

  if (umidadePct < 30) {
    Serial.println("SOLO SECO");
  } else if (umidadePct < 70) {
    Serial.println("UMIDADE MODERADA");
  } else {
    Serial.println("SOLO UMIDO");
  }

  delay(1000);
}