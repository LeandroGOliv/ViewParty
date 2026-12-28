# Measuring the codecs of a screen

Compares VP8, H.264, VP9 and AV1 at 1080p60 while a game runs on the computer that
shares. It needs Windows or Linux with Google Chrome installed and LiveKit running
(`pnpm livekit`). The use of the graphics card is only read from NVIDIA cards.

## Before

- Close everything else, and leave the computer alone until it ends.
- The main screen must be 1920×1080 at 100% scale, or the scene is resized.

## With the scene of the project

```sh
MEASURE_MODE=scene pnpm measure
```

It takes about 15 minutes, without sound: three rounds of 20 measured seconds for each codec, and for the
scene alone. The scene (`e2e/measure/scene.html`) uses the graphics card as much as it
can and four threads of the processor. Every picture has its number drawn on it, so the
measurement knows which pictures arrived and how close they are to the original.

## With a real game

Open the game at 1920×1080 in borderless window mode, without a limit of frames per
second, in a place that can be repeated. Then:

```sh
MEASURE_MODE=game pnpm measure
```

Go back to the game and repeat the same path in each run. Read the frames per second in
the counter of the game or of the graphics card: the measurement does not see them. The
sharpness is then the one that the browser tells, where it does.

## Other options

- Without `MEASURE_MODE` it is a rehearsal: nothing appears on the screen, and the numbers
  only show that the measurement works.
- `MEASURE_LIMIT=120` limits the pictures per second of the scene, as many games do.
- `MEASURE_CODECS=none,av1`, `MEASURE_ROUNDS=1` and `MEASURE_SECONDS=10` make it shorter.

In PowerShell, set a variable before the command: `$env:MEASURE_MODE = "scene"`.

The results go to `e2e/measure/results`, which is not committed, and a summary is printed.

The numbers that chose the current codec are in
[ADR 11](adr/0011-screen-codec.md).

## Looking at a normal session

Press `D` in a room to see the numbers of every video. To share with another codec, run
`localStorage.setItem("viewparty:codec", "av1")` in the console of the browser before
sharing, and `localStorage.removeItem("viewparty:codec")` to go back.
