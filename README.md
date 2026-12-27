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

## Documentation

- [Glossary](GLOSSARY.md)
- [Architecture decisions](docs/adr)

## License

[MIT](LICENSE)
