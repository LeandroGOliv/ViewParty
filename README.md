# ViewParty

Browser app for sharing screens and webcams between friends. Someone creates a room,
sends the link, and the others join with a nickname. There are no accounts, and rooms
disappear after everyone leaves.

**Status:** early development. Friends can join a room, share screens with sound,
turn on webcams and choose what is on the stage. See [Produção](docs/production.md) for the
production setup, in Portuguese, and the
[issues](https://github.com/LeandroGOliv/ViewParty/issues) for what comes next.

## Running locally

You need Node 24 and pnpm 12.

```sh
pnpm install
cp .env.example .env
pnpm livekit   # needs Docker, see below
pnpm dev
```

Open <http://localhost:5173> and create a room with the `GROUP_PASSWORD` of `.env`. The
server does not start without that password. The ports, the limits of a room and the
LiveKit address are also in `.env`.

### LiveKit

Video goes through LiveKit, which runs in Docker:

```sh
pnpm livekit       # start it and wait until it is ready
pnpm livekit:stop
```

It uses ports 7880, 7881 and 7882 (UDP), only on this computer. If Docker is a problem
on Windows, download the Windows build of the version in
[compose.yaml](compose.yaml) from the
[LiveKit releases](https://github.com/livekit/livekit/releases) and run
`livekit-server.exe --config infra/livekit.dev.yaml --node-ip 127.0.0.1`.

### Tests with real video

With LiveKit running:

```sh
pnpm test:integration
pnpm --filter @viewparty/e2e exec playwright install chromium firefox webkit   # only once
pnpm test:e2e
```

## Compatibility

Watching and using the webcam should work in recent versions of all of these. Sharing a
screen needs a computer.

| Browser | Watch with sound | Webcam | Share a screen | Checked by |
|---|---|---|---|---|
| Chrome and Edge, computer | Yes | Yes | Yes, with sound | Automated tests, in Chromium |
| Firefox, computer | Yes | Yes | Yes, without sound | Automated tests, except sharing |
| Safari, Mac | Expected | Expected | Expected, without sound | Not checked yet |
| Chrome, Android | Expected | Expected, front and back | No | Not checked yet on a device |
| Safari, iPhone | Expected | Expected, front and back | No | Not checked yet on a device |

On an iPhone, the volume is changed only by the buttons of the phone, and the full screen
uses the player of the system. See [Testing on a phone](docs/phone.md).

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the web app and the server |
| `pnpm dev:phone` | The same, open to phones of the local network |
| `pnpm build` | Builds both apps |
| `pnpm typecheck` | Checks types |
| `pnpm lint` | Checks lint rules and formatting |
| `pnpm format` | Fixes formatting and safe lint problems |
| `pnpm test` | Runs the unit tests |
| `pnpm test:integration` | Tests the server against LiveKit |
| `pnpm test:e2e` | Tests the app, and video between two browsers |
| `pnpm production` | Runs the production setup on this computer |
| `pnpm production:test` | Tests the app against that setup |
| `pnpm check` | Runs typecheck, lint and unit tests |

`pnpm install` also installs a Git hook that runs `pnpm check` before each push.
If dependencies were already up to date, pnpm skips that step: run `pnpm run prepare`
once.

## Protection of `main`

CI runs typecheck, lint, all the tests and build on every PR. The rules of the `main` branch
are in [.github/rulesets/main.json](.github/rulesets/main.json). An administrator
applies them once with:

```sh
gh api repos/LeandroGOliv/ViewParty/rulesets --input .github/rulesets/main.json
```

## Documentation

- [Glossary](GLOSSARY.md)
- [Architecture decisions](docs/adr)

## License

[MIT](LICENSE)
