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

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Starts the web app and the server |
| `pnpm build` | Builds both apps |
| `pnpm typecheck` | Checks types |
| `pnpm lint` | Checks lint rules and formatting |
| `pnpm format` | Fixes formatting and safe lint problems |
| `pnpm test` | Runs the tests |
| `pnpm check` | Runs typecheck, lint and tests |

`pnpm install` also installs a Git hook that runs `pnpm check` before each push.
If dependencies were already up to date, pnpm skips that step: run `pnpm run prepare`
once.

## Protection of `main`

CI runs typecheck, lint, tests and build on every PR. The rules of the `main` branch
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
