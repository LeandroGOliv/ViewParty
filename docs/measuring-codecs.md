# Medir os codecs da tela

Compara VP8, H.264, VP9 e AV1 em 1080p60 enquanto um jogo roda no computador de quem
compartilha. Precisa de Windows ou Linux com o Google Chrome instalado e do LiveKit
rodando (`pnpm livekit`). O uso da placa de vídeo só é lido em placas NVIDIA.

## Antes de começar

- Feche todo o resto e não use o computador até terminar.
- A tela principal precisa estar em 1920×1080 com escala de 100%. Caso contrário, a cena
  é redimensionada.

## Com a cena do projeto

```sh
MEASURE_MODE=scene pnpm measure
```

Leva cerca de 15 minutos, sem som: três rodadas de 20 segundos medidos para cada codec e
para a cena sozinha. A cena (`e2e/measure/scene.html`) usa a placa de vídeo ao máximo e
quatro threads do processador. Cada quadro tem o próprio número desenhado nele. Assim, a
medição sabe quais quadros chegaram e o quanto se parecem com o original.

## Com um jogo real

Abra o jogo em 1920×1080, em janela sem bordas, sem limite de quadros por segundo e em um
ponto que dê para repetir. Depois:

```sh
MEASURE_MODE=game pnpm measure
```

Volte ao jogo e repita o mesmo trajeto em cada medição. Leia os quadros por segundo no
contador do jogo ou da placa de vídeo, porque a medição não os enxerga. Nesse modo, a
nitidez é a que o navegador informa, quando ele informa.

## Outras opções

- Sem `MEASURE_MODE`, é um ensaio: nada aparece na tela, e os números só mostram que a
  medição funciona.
- `MEASURE_LIMIT=120` limita os quadros por segundo da cena, como muitos jogos fazem.
- `MEASURE_CODECS=none,av1`, `MEASURE_ROUNDS=1` e `MEASURE_SECONDS=10` encurtam a medição.

No PowerShell, defina a variável antes do comando: `$env:MEASURE_MODE = "scene"`.

Os resultados vão para `e2e/measure/results`, que não entra nos commits, e um resumo
aparece no terminal.

Os números que definiram o codec atual estão no [ADR 11](adr/0011-screen-codec.md), em
inglês.

## Acompanhar uma sessão normal

Aperte `D` em uma sala para ver os números de cada vídeo. Para compartilhar com outro
codec, rode `localStorage.setItem("viewparty:codec", "av1")` no console do navegador antes
de compartilhar. Para voltar ao padrão, rode `localStorage.removeItem("viewparty:codec")`.
