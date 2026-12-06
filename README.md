# Arena HidroSmart

Protótipo do hackathon **BTX 2026 – Elas em Campo**
Um sistema de baixo custo que ajuda centros de treinamento de futebol feminino a manter o gramado em boas condições, reaproveitando a água da chuva, e que mostra isso em um painel que funciona sem internet.

## Contexto

Muitos campos usados por times femininos, inclusive de clubes menores, têm gramado e drenagem precários, e falta dinheiro para reformas. A hipótese do projeto é que **piso digno** é parte de uma estrutura segura para as atletas, e que dá para melhorar o cuidado com o campo de forma barata: captar a chuva, separar a água limpa da suja, irrigar quando o solo pede e registrar tudo como prova para quem financia.

O protótipo é uma **maquete** (caixa-campo com camadas de drenagem e grama) ligada a um Arduino e a um painel local. A água tratada pode servir para irrigação e para lavagem de áreas externas (não para uso potável).

## O que o protótipo faz

- **Turbidímetro** (LED + LDR): decide se a água drenada está limpa ou suja.
- **Calha com servo**: desvia a água limpa para o _Reúso_ e a suja para o _Descarte_.
- **Sensor de umidade do solo**: indica solo seco, faixa segura ou risco de poça.
- **Relé + bomba 5 V**: irriga quando o solo está seco, com limites de segurança no firmware.
- **Painel offline**: mostra o estado em tempo real, gráficos, métricas da sessão e exporta CSV.

## Estrutura de pastas

```
arena-hidrosmart/
├── README.md
├── .editorconfig            padrão de edição (indentação, fim de linha)
├── .gitignore               ignora CSVs exportados e lixo do sistema
├── firmware/
│   └── main/main.ino        código do Arduino Uno (responsável: quem montou o hardware)
├── painel/                  tudo que roda no navegador
│   ├── index.html           só a estrutura da página
│   ├── css/
│   │   └── style.css        visual (tema claro e escuro)
│   ├── lib/
│   │   └── chart.min.js     Chart.js 4.4.1 local, para não depender de internet
│   └── js/
│       ├── config.js        limiares e calibração (o arquivo que mais se edita)
│       ├── util.js          funções pequenas de apoio
│       ├── estado.js        regras: poça > irrigação > solo seco > campo apto
│       ├── metricas.js      tempo de bomba, litros estimados, descartes, faixa segura
│       ├── relatorio.js     histórico da sessão e exportação em CSV
│       ├── graficos.js      gráficos de turbidez e umidade
│       ├── escala.js        conversão bancada → campo real
│       ├── simulacao.js     modo demo, sem Arduino
│       ├── serial.js        conexão USB (Web Serial)
│       └── app.js           liga tudo e atualiza a tela
└── tests/
    └── run.js               testes automáticos das regras (Node.js)
```

Cada arquivo de `painel/js/` tem uma responsabilidade só. As regras (`estado`, `metricas`, `relatorio`) não mexem
na tela, por isso podem ser testadas sozinhas. Só `app.js` toca no HTML.

## Como executar

### Painel

1. Abra a pasta `arena-hidrosmart` no VS Code.
2. Abra `painel/index.html` no Chrome ou Edge (duplo clique no arquivo funciona).
3. Clique em **Simular** para ver o painel funcionando sem hardware, ou em **Conectar USB** com o Arduino ligado.

Se a conexão USB não funcionar abrindo o arquivo direto, sirva a pasta localmente e acesse `http://localhost:8000`. A extensão **Live Server** do VS Code também serve.

### Firmware

1. Abra `firmware/main/main.ino` na Arduino IDE.
2. Selecione a placa **Arduino Uno** e a porta correta, e envie o código.
3. **Feche o Serial Monitor** antes de conectar o painel: só um programa pode usar a porta.
4. O Uno reinicia quando a porta é aberta, então os primeiros segundos podem vir sem dados.

Observação: o painel só depende do formato dos dados abaixo. Quem mexer no firmware pode mudar pinos e lógica
livremente, desde que mantenha esse formato (ou avise para ajustar o painel).

### Botões do painel

| Conectar USB: lê os dados do Arduino pela porta serial |
| Simular: gera chuva, drenagem e irrigação de mentira, ciclo de 60 s |
| Parar: encerra a USB ou a simulação |
| Baixar dados: exporta o histórico da sessão em CSV |
| Zerar: limpa histórico, gráficos e métricas |

## Estados do painel

O status principal descreve o **gramado**, em ordem de prioridade:
| Risco de poça: umidade em % igual ou acima de 85 |
| Irrigação ativa: bomba ligada |
| Solo seco: leitura bruta de umidade acima de 600 |
| Campo apto: nenhum dos anteriores |
| Sem dados recentes: a USB parou de enviar por mais de 3 s |

A etiqueta **Água** é separada e descreve a **calha**: _Reúso_ (água limpa vai para o reservatório) ou _Descarte_(água suja vai embora). Ela não diz que a água já foi usada.

## Calibração

Tudo em `painel/js/config.js`:

| `VAZAO_BOMBA_ML_S`:medir quanto a bomba enche em 10 s e converter para mL/s. Enquanto for 0, os litros aparecem como "–" |
| `AREA_CAIXA_M2`:medir a caixa-campo (hoje 0,06 é uma estimativa) |
| `AREA_CAMPO_M2`: 7.140 m² (campo de referência) |
| `UMID_SECO_BRUTO`/`UMID_MOLHADO_BRUTO`: leitura com solo seco e com solo encharcado |
| `UMID_PRECISA_AGUA`/`UMID_OK_ABAIXO`: devem acompanhar os limiares do firmware (600 e 520) |
| `LIMIAR_TURBIDEZ`: usado só se o firmware não enviar `limpa` |

## Testes

```
node tests/run.js
```

Roda 20 verificações das regras (estados, métricas, CSV, leitura da serial) e deve terminar com `20 testes passaram`. Não precisa de `npm install`. Rode antes da apresentação, depois de qualquer ajuste.

## Limites e honestidade dos números

- Os **litros são estimados** (tempo de bomba × vazão medida), não medidos por hidrômetro.
- A conversão bancada → campo é só geometria (litros ÷ área = mm de chuva), não uma previsão de demanda.
- A água é de **reúso não potável**; a turbidez não é o único critério de qualidade (confirmar normas como a NBR 15527 antes de qualquer uso real).
- A ligação entre piso e lesão é uma **hipótese**; o protótipo monitora condições do campo, não previne lesões por si.
- Os limiares foram ajustados para a maquete e precisam de calibração em cada instalação.
