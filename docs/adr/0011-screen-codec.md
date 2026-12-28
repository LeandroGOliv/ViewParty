# 11. Send screens in H.264

- Status: Accepted
- Date: 2026-12-27

## Context

Who shares a screen is usually playing, so the codec must not take the game's fluidity.
After that come the fluidity and the sharpness for who watches. The default also has to
work without a graphics card that encodes AV1.

We measured the four codecs at 1080p60 and up to 8 Mbps with `pnpm measure`
([how](../measuring-codecs.md)): three rounds of 20 seconds for each one, after 30 seconds
for the bitrate to settle, all with the same 3D scene. These are the averages:

| | Scene alone | VP8 | H.264 | VP9 | AV1 |
|---|---|---|---|---|---|
| Scene, pictures per second | 258 | 224 | 217 | 211 | 203 |
| Scene, slowest hundredth | 219 | 150 | 156 | 142 | 111 |
| Processor of the computer | 44% | 60% | 67% | 76% | 88% |
| Received per second | | 9 | 51 | 55 | 53 |
| Sharpness (PSNR, dB) | | 28.8 | 28.7 | 29.1 | 29.3 |
| Megabits per second | | 2.7 | 7.1 | 8.0 | 7.9 |

Equipment: Ryzen 5 5600, GeForce RTX 5060 Ti (driver 621.47), 32 GB, Windows 11, Chrome
159.0.8154.113, one viewer.

- VP8 weighs little because it drops most of the pictures of a scene this detailed.
- H.264 went down to 720p in two rounds to spare the processor, and in the other one it
  received 42 pictures per second instead of 56.
- No codec used the encoder of the graphics card, although Chrome lists H.264 and AV1 as
  supported by it. We did not find out why.

## Decision

- Screens are sent in H.264. Among the codecs that arrive fluid, it is the one that takes
  the least from the scene. VP9 is the closest one, with a steadier 1080p.
- LiveKit sends VP8 too when someone in the room cannot receive H.264.
- A screen has three versions, not two. With exactly two, LiveKit never starts the other
  codec and that person sees nothing (<https://github.com/livekit/livekit/pull/5340>).
- Cameras stay in VP8.

## Consequences

- On a slow connection the picture may go back and forth between 360p and 180p. At 500 kbps
  this happened to two of four viewers for long periods, and in VP8 all stayed at 360p.
- Sending also in VP8 costs more processor while such a person is in the room.
- The scene is not a real game, and the viewer ran on the same computer, which adds to the
  load of every codec. Repeat it with a real game before trusting small differences.
- Measure again if Chrome starts to encode on the graphics card, which could favor AV1.
