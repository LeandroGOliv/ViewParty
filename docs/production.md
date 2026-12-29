# Produção

O app roda em uma VPS com Coolify, em duas partes que são publicadas separadamente:

| Parte | Arquivo | O que acontece ao publicar |
|---|---|---|
| App | `compose.app.yaml` | A página fica fora do ar por alguns segundos. Os vídeos continuam |
| LiveKit | `compose.livekit.yaml` | **Todas as salas abertas são encerradas** |

O motivo dessa divisão está no [ADR 12](adr/0012-production-setup.md).

## Endereços

São três nomes no DNS, todos apontando para o IP da VPS. Nos exemplos, o domínio é
`example.com`:

| Nome | Para que serve |
|---|---|
| `viewparty.example.com` | O app |
| `livekit.viewparty.example.com` | A conexão das salas |
| `turn.viewparty.example.com` | O caminho do vídeo em redes que só liberam a web |

## Variáveis

Nenhum segredo tem valor padrão, e o app não inicia com os valores do `.env.example`.

| Variável | App | LiveKit | Valor |
|---|---|---|---|
| `GROUP_PASSWORD` | Sim | | A senha que cria salas |
| `LIVEKIT_API_KEY` | Sim | Sim | Um nome qualquer, igual nas duas partes |
| `LIVEKIT_API_SECRET` | Sim | Sim | Pelo menos 32 caracteres aleatórios, igual nas duas partes |
| `LIVEKIT_URL` | Sim | | `wss://livekit.viewparty.example.com` |
| `NODE_IP` | | Sim | O IP público da VPS |
| `TURN_DOMAIN` | | Sim | `turn.viewparty.example.com` |
| `ROOM_MAX_PARTICIPANTS` | Opcional | | Pessoas por sala. O padrão é 6 |
| `ROOM_EXPIRY_SECONDS` | Opcional | | Quanto dura uma sala vazia. O padrão é 1800, ou 30 minutos |
| `LIVEKIT_API_URL` | Opcional | | Deixe vazia: só serve para testes |
| `TURN_PRIVATE_PEERS` | | Opcional | Deixe vazia: só serve para testes |

Para gerar um segredo: `openssl rand -hex 32`.

## Portas

| Porta | Uso |
|---|---|
| 80 e 443 (TCP) | Proxy do Coolify: app, salas e TURN |
| 7882 (UDP) | Vídeo, o caminho normal |
| 7881 (TCP) | Vídeo em redes que bloqueiam UDP |

## Testar neste computador

Com o Docker aberto e o LiveKit de desenvolvimento parado (`pnpm livekit:stop`), porque os dois
usam as mesmas portas:

```sh
pnpm production        # monta e sobe tudo
pnpm production:test   # testes ponta a ponta contra esse ambiente
pnpm production:stop
```

O app abre em <https://viewparty.localhost>. O navegador avisa que não conhece o certificado,
porque ele é criado só neste computador. A senha do grupo fica em `.production/settings`.

Os testes abrem vários navegadores escondidos e pesam no processador. O CI roda os mesmos
testes em cada PR.
