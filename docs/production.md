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
| `ROOM_MAX_SECONDS` | Opcional | | Quanto dura qualquer sala. O padrão é 14400, ou 4 horas. Vale para as salas criadas depois da mudança |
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

## Primeira instalação

Siga na ordem. Troque `example.com` pelo domínio real, que **não deve aparecer no repositório,
nas issues nem nos PRs**.

### 1. DNS, na Vercel

Em **Domains > o domínio > DNS Records**, crie três registros do tipo `A` com o IP da VPS:

| Name | Value |
|---|---|
| `viewparty` | IP da VPS |
| `livekit.viewparty` | IP da VPS |
| `turn.viewparty` | IP da VPS |

### 2. LiveKit, no Coolify

1. Crie um projeto `ViewParty` e, nele, um recurso do repositório, conectado por um **GitHub
   App**, na branch `main`. Nas permissões desse GitHub App, deixe **Deployments** em **No
   access** e clique em **Refetch** no Coolify. Com ela em escrita, o Coolify publica no GitHub, à
   vista de todos, o endereço do site e o do painel. O deploy automático não precisa dela.
2. Em **General**, escolha **Compose** em *Build strategy* e troque *Docker compose location*
   para `/compose.livekit.yaml`. O valor que já vem lá, `/compose.yaml`, é o de desenvolvimento.
   Salve e clique em **Reload Compose**.
3. No fim da mesma página, desmarque **Escape special characters in labels?** e salve. Com ela
   marcada, o proxy não recebe o endereço do `turn`.
4. Em **Domains**, dê ao serviço `livekit` o endereço
   `https://livekit.viewparty.example.com:7880`. O `:7880` é a porta interna: o endereço
   público continua sem ela. Se o Coolify criar também um com `www`, remova: ele não está no
   DNS, e o certificado falharia.
5. Preencha as variáveis da tabela acima, na aba de produção. Gere o segredo com
   `openssl rand -hex 32`.
6. Em **Advanced**, troque *Auto deploy* para **Manual deployments only** e deixe *Preview
   Deployments* desligado.
7. Clique em **Deploy**.

### 3. App, no Coolify

1. No mesmo projeto, crie outro recurso igual, com o arquivo `/compose.app.yaml`. Se em
   **Domains** aparecer o serviço `livekit`, o arquivo está errado ou falta o **Reload Compose**.
2. Em **Domains**, dê ao serviço `app` o endereço `https://viewparty.example.com:3000`, e
   remova o com `www`, se houver.
3. Preencha as variáveis. A chave e o segredo são os mesmos do LiveKit, copiados inteiros.
4. Troque *Auto deploy* para **Manual deployments only** e clique em **Deploy**. O automático
   entra depois que tudo passar no passo 6.

### 4. Firewall, na Hostinger

No painel da VPS, em **Firewall**, libere só o que está abaixo e bloqueie o resto. Use esse
firewall, e não o `ufw`: o Docker abre portas sem passar pelo `ufw`.

| Porta | Protocolo |
|---|---|
| 22 | TCP |
| 80 e 443 | TCP |
| 7881 | TCP |
| 7882 | UDP |

**Antes de bloquear**, veja se outros projetos da VPS usam mais portas e se o painel do Coolify
abre pelo próprio domínio. Se ele só abre em `http://IP:8000`, dê um domínio a ele primeiro, ou
você perde o acesso ao painel.

### 5. SSH e atualizações

Na VPS, com uma chave SSH já funcionando. Mantenha a sessão atual aberta e teste o acesso em
outra antes de sair, para não ficar trancado do lado de fora:

```sh
sudo tee /etc/ssh/sshd_config.d/00-only-keys.conf <<'FIM'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin prohibit-password
FIM
sudo sshd -t && sudo systemctl reload ssh
sudo sshd -T | grep -i passwordauthentication   # deve mostrar "no"

sudo apt install unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades

# Espaço para o vídeo que chega por UDP, recomendado pelo LiveKit
echo 'net.core.rmem_max=5000000' | sudo tee /etc/sysctl.d/90-livekit.conf
sudo sysctl --system
```

Depois, publique o LiveKit de novo: ele só lê esse espaço ao iniciar.

O painel do Coolify controla a VPS inteira. Nele, ligue o 2FA da sua conta, use uma senha que não
exista em outro lugar, desligue o cadastro de novos usuários e mantenha a versão atualizada.

### 6. Conferir

Do seu computador, fora da VPS:

```sh
pnpm production:check viewparty.example.com
```

Ele confere certificados, app, LiveKit e portas. O que só dá para testar com pessoas:

- Duas redes diferentes, como Wi-Fi e 4G, transmitindo e assistindo.
- Uma rede que bloqueia UDP. Para simular no Windows, em um PowerShell de administrador:

  ```powershell
  New-NetFirewallRule -DisplayName "ViewParty sem UDP" -Direction Outbound -Protocol UDP -RemotePort 7882 -Action Block
  # entre em uma sala e assista a uma tela; depois:
  Remove-NetFirewallRule -DisplayName "ViewParty sem UDP"
  ```

### 7. Ligar o deploy automático do app

**Só no recurso do app.** O do LiveKit continua em **Manual deployments only** para sempre,
porque publicá-lo encerra as salas.

1. Em **Git Source**, confira se a branch é `main` e se *Commit SHA* é `HEAD`.
2. Em **General**, cole em *Watch paths* a lista abaixo e salve. Ela faz o Coolify publicar só
   quando muda algo que faz parte do app:

   ```text
   .dockerignore
   Dockerfile
   compose.app.yaml
   package.json
   pnpm-lock.yaml
   pnpm-workspace.yaml
   tsconfig.base.json
   e2e/package.json
   apps/**
   !apps/**/*.test.*
   !apps/web/src/fake-room.ts
   !apps/web/src/ui-test.tsx
   !apps/web/ui-test.html
   ```

3. Em **Advanced**, ligue o *Auto deploy*.

A ordem das linhas importa: as que começam com `!` são exceções e ficam no fim. Se a lista mudar
aqui, cole de novo no Coolify. Com o campo vazio, qualquer merge publica o app.

### Se algo falhar

| O que aparece | O que fazer |
|---|---|
| O app fica em `Restarting` | Em **Runtime Logs**, a linha `Error:` diz qual variável está errada. Corrija e publique de novo |
| "Site not available" | O serviço não está rodando, ou o endereço foi adicionado depois do último deploy: publique de novo |
| Só o certificado de `turn` falha | Confira **Escape special characters in labels?** no LiveKit e publique de novo |

## Publicar uma versão

- **App:** sozinho, a cada merge na `main` que muda o app. Merges só de documentação ou testes não
  publicam nada. Acompanhe em **Deployment Logs**. Para publicar à mão, por exemplo depois de
  mudar uma variável, clique em **Redeploy**.
- **LiveKit:** antes, confira se há salas em uso com `lk room list` (abaixo). Publicar encerra
  todas.

## Voltar à versão anterior

Se a versão nova não puder ser montada, o Coolify mantém a atual no ar, e não é preciso voltar. Se
ela for montada mas não funcionar, o site fica fora do ar até você voltar. Os vídeos das salas
abertas continuam.

1. No GitHub, copie o código do último commit da `main` que funcionava.
2. No Coolify, no recurso do app, troque *Auto deploy* para **Manual deployments only**. Sem isso,
   o próximo merge publica a `main` de novo, mesmo com um commit fixado.
3. Em **Git Source**, cole o código em *Commit SHA*, salve e clique em **Redeploy**.
4. Depois do merge da correção, volte o campo para `HEAD`, clique em **Redeploy** e ligue o *Auto
   deploy* de novo.

## Logs

No Coolify, em **Logs** de cada recurso. Eles não guardam senhas, tokens nem códigos de sala.
Cada serviço mantém até 30 MB.

O LiveKit só registra avisos e erros, porque o nível `info` grava o endereço IP de quem entra. Para
investigar um problema de vídeo, troque `level: warn` por `level: info` em `compose.livekit.yaml`, e
volte depois. As duas trocas encerram as salas.

## Trocar segredos

- **Senha do grupo:** mude `GROUP_PASSWORD` no app e publique. Quem tinha a antiga salva no
  navegador precisa digitar a nova. As salas abertas continuam.
- **Chave do LiveKit:** mude `LIVEKIT_API_KEY` e `LIVEKIT_API_SECRET` nas duas partes, com os
  mesmos valores, e publique as duas. As salas são encerradas.

## Remover alguém ou encerrar uma sala

O LiveKit tem uma ferramenta para isso, a `lk`. Na VPS, por SSH, vire root com `sudo -i`, porque só
ele usa o Docker, cole uma vez no fim do `~/.bashrc` e abra outra sessão. Ela lê as chaves do próprio LiveKit, então nenhum segredo é
digitado:

```sh
lk() {
  local id keys
  id=$(docker ps --format '{{.ID}} {{.Image}}' | awk '$2 ~ /^livekit\/livekit-server/ {print $1; exit}')
  keys=$(docker exec "$id" printenv LIVEKIT_KEYS)
  LIVEKIT_API_KEY="${keys%%: *}" LIVEKIT_API_SECRET="${keys##*: }" \
    docker run --rm --network "container:$id" -e LIVEKIT_API_KEY -e LIVEKIT_API_SECRET \
    -e LIVEKIT_URL=http://127.0.0.1:7880 livekit/livekit-cli:v3.0.2 --legacy-auth --yes "$@"
}
```

```sh
lk room list                                   # salas abertas e quantas pessoas há em cada uma
lk room participants list --json NOME_DA_SALA  # quem está nela: "name" é o apelido
lk room participants remove --room NOME_DA_SALA --identity IDENTIDADE
lk room delete NOME_DA_SALA                    # encerra a sala para todos
```

O nome da sala é um código interno, diferente do que aparece no link.

**Quem foi removido e ainda tem o link consegue entrar de novo.** Se a pessoa não deveria ter o
acesso, encerre a sala, crie outra e mande o novo link só para quem deve entrar. Se ela também
souber a senha do grupo, troque a senha.
