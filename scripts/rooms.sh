#!/bin/bash
# A menu for the open rooms, used on the server. How to install it: docs/production.md.
#   sudo salas              opens the menu
#   sudo salas room list    passes any other command on to the tool of LiveKit

# The keys come from LiveKit itself, so nobody types or saves them.
container=$(docker ps --format '{{.ID}} {{.Image}}' |
  awk '$2 ~ /^livekit\/livekit-server/ { print $1; exit }')
if [ -z "$container" ]; then
  echo "Não encontrei o LiveKit. Ele está rodando? Você usou sudo?" >&2
  exit 1
fi
keys=$(docker exec "$container" printenv LIVEKIT_KEYS)
export LIVEKIT_API_KEY="${keys%%: *}" LIVEKIT_API_SECRET="${keys##*: }"

lk() {
  docker run --rm --network "container:$container" \
    -e LIVEKIT_API_KEY -e LIVEKIT_API_SECRET -e LIVEKIT_URL=http://127.0.0.1:7880 \
    livekit/livekit-cli:v3.0.2 --legacy-auth --yes "$@" </dev/null
}

if [ $# -gt 0 ]; then
  lk "$@"
  exit
fi

# Shows what went wrong instead of an empty list, which would look like a closed room.
ask_livekit() {
  if ! lk "$@" 2>"$errors"; then
    printf '\nO LiveKit não respondeu:\n' >&2
    cat "$errors" >&2
    kill "$menu"
  fi
}
menu=$$
errors=$(mktemp)
trap 'rm -f "$errors"' EXIT
trap 'exit 1' TERM

# The server may not have a program that reads JSON. The tool always writes one field per line,
# and the spaces before it tell whose field it is. A nickname cannot break the line.
#
# One line per room, the newest first: name, when it was created and how many people it has.
list_rooms() {
  ask_livekit room list --json | awk '
    function value() { sub(/^ *"[^"]*": *"?/, ""); sub(/"?,?$/, ""); return $0 }
    /^      "name":/ { name = value() }
    /^    \{/ { name = ""; people = 0 }
    /^      "creationTime":/ { created = value() }
    /^      "numParticipants":/ { people = value() }
    /^    \}/ { print name "\t" created "\t" people }' |
    sort -t "$(printf '\t')" -k2,2nr -k1,1
}

# One line per person: identity, nickname, what is on air and its tracks.
list_people() {
  ask_livekit room participants list --json "$1" | awk '
    function value() { sub(/^ *"[^"]*": *"?/, ""); sub(/"?,?$/, ""); return $0 }
    function end_track() {
      if (track != "" && !muted) {
        tracks = tracks " " track
        if (source == "SCREEN_SHARE") shows = shows (shows ? ", " : "") "tela"
        if (source == "CAMERA") shows = shows (shows ? ", " : "") "câmera"
      }
      track = source = ""; muted = 0
    }
    /^    \{/ { identity = name = shows = tracks = "" }
    /^      "identity":/ { identity = value() }
    /^      "name":/ {
      name = value()
      gsub(/\\"/, "\"", name)
      gsub(/[[:cntrl:]]/, "", name)
    }
    /^          "sid":/ { track = value() }
    /^          "source":/ { source = value() }
    /^          "muted": *true/ { muted = 1 }
    /^        \}/ { end_track() }
    /^    \}/ {
      print identity "\t" (name ? name : "sem apelido") "\t" (shows ? shows : "-") "\t" tracks
    }' | sort -t "$(printf '\t')" -k2,2 -k1,1
}

ask() {
  printf '\n%s ' "$1"
  read -r answer || exit 0
}

confirm() {
  ask "$1 (s/N)"
  [ "$answer" = "s" ] || [ "$answer" = "S" ]
}

# Whether the answer is one of the numbers from 1 to $1.
chose() {
  [[ "$answer" =~ ^[1-9][0-9]?$ ]] && [ "$answer" -le "$1" ]
}

age() {
  local minutes=$((($(date +%s) - $1) / 60))
  if [ "$minutes" -ge 60 ]; then
    echo "$((minutes / 60))h$(printf '%02d' $((minutes % 60)))"
  else
    echo "$minutes min"
  fi
}

manage_person() {
  local room=$1 identity=$2 name=$3 tracks=$4 track
  printf '\n%s\n' "$name"
  echo "  1) Expulsar (pode voltar enquanto tiver o link)"
  echo "  2) Cortar a tela e a câmera (pode ligar de novo)"
  echo "  3) Deixar só assistindo"
  echo "  4) Deixar transmitir de novo"
  ask "O que fazer? Enter volta."
  case "$answer" in
    1)
      confirm "Expulsar $name?" &&
        lk room participants remove --room "$room" --identity "$identity"
      ;;
    2)
      confirm "Cortar o que $name está mostrando?" &&
        for track in $tracks; do
          lk room mute-track --room "$room" --identity "$identity" --mute "$track"
        done
      ;;
    3)
      confirm "Deixar $name só assistindo?" &&
        lk room participants update --room "$room" --identity "$identity" \
          --permissions '{"can_subscribe":true,"can_publish":false}'
      ;;
    4)
      confirm "Deixar $name transmitir de novo?" &&
        lk room participants update --room "$room" --identity "$identity" \
          --permissions '{"can_subscribe":true,"can_publish":true}'
      ;;
  esac
}

manage_room() {
  local room=$1 people identity name shows tracks number
  while true; do
    mapfile -t people < <(list_people "$room")
    printf '\nPessoas na sala:\n'
    [ ${#people[@]} -eq 0 ] && echo "  Ninguém."
    number=0
    for person in "${people[@]}"; do
      IFS=$'\t' read -r identity name shows tracks <<<"$person"
      number=$((number + 1))
      [ "$shows" = "-" ] && shows="" || shows=" ($shows)"
      printf '  %s) %s%s\n' "$number" "$name" "$shows"
    done
    ask "Número da pessoa, e = encerrar a sala, v = voltar, s = sair:"
    case "$answer" in
      s) exit 0 ;;
      v) return ;;
      e)
        if confirm "Encerrar a sala para todos?"; then
          lk room delete "$room"
          return
        fi
        ;;
      *)
        if chose ${#people[@]}; then
          IFS=$'\t' read -r identity name shows tracks <<<"${people[answer - 1]}"
          manage_person "$room" "$identity" "$name" "$tracks"
        fi
        ;;
    esac
  done
}

while true; do
  mapfile -t rooms < <(list_rooms)
  printf '\nSalas abertas:\n'
  [ ${#rooms[@]} -eq 0 ] && echo "  Nenhuma sala aberta."
  number=0
  for line in "${rooms[@]}"; do
    IFS=$'\t' read -r room created count <<<"$line"
    number=$((number + 1))
    # This count is some seconds late. Choosing the room shows who is there now.
    if [ "$count" -eq 0 ]; then
      printf '  %s) vazia, aberta há %s\n' "$number" "$(age "$created")"
      continue
    fi
    people=$(list_people "$room")
    count=$(printf '%s' "$people" | grep -c '')
    names=$(printf '%s' "$people" | cut -f2 | paste -sd, - | sed 's/,/, /g')
    [ "$count" -eq 1 ] && word="pessoa" || word="pessoas"
    printf '  %s) %s %s, aberta há %s%s\n' \
      "$number" "$count" "$word" "$(age "$created")" "${names:+: $names}"
  done
  ask "Número da sala, Enter = atualizar, s = sair:"
  [ "$answer" = "s" ] && exit 0
  if chose ${#rooms[@]}; then
    manage_room "${rooms[answer - 1]%%$'\t'*}"
  fi
done
