# ViewParty

Browser app for sharing screens and webcams between friends. Someone creates a room,
sends the link, and the others join with a nickname. There are no accounts, and rooms
disappear after everyone leaves.

**Status:** early development. The repository has the project foundation; rooms and
streaming are not built yet. See the
[issues](https://github.com/LeandroGOliv/ViewParty/issues) for what comes next.

## Running locally

You need Node 24 and pnpm 12.

```sh
pnpm install
pnpm dev
```

Open <http://localhost:5173>. The server listens on port 3000. To change that, copy
`.env.example` to `.env` and edit it.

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
`livekit-server.exe --config infra/livekit.dev.yaml`.

### Tests with real video

With LiveKit running:

```sh
pnpm test:integration
pnpm --filter @viewparty/e2e exec playwright install chromium   # only once
pnpm test:e2e
```

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the web app and the server |
| `pnpm build` | Builds both apps |
| `pnpm typecheck` | Checks types |
| `pnpm lint` | Checks lint rules and formatting |
| `pnpm format` | Fixes formatting and safe lint problems |
| `pnpm test` | Runs the unit tests |
| `pnpm test:integration` | Tests the server against LiveKit |
| `pnpm test:e2e` | Tests video between two browsers, and the basic components |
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
