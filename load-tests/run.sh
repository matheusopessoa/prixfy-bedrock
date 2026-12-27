#!/bin/sh
# Sobe o ambiente isolado, roda um perfil do k6 e apaga tudo no fim.
# Uso: load-tests/run.sh <smoke|load|stress|limit>
set -eu

profile="${1:-smoke}"
cd "$(dirname "$0")/.."

if [ ! -f "load-tests/$profile.js" ]; then
  echo "Perfil desconhecido: $profile (use smoke, load, stress ou limit)" >&2
  exit 2
fi

compose() {
  docker compose -f docker-compose.load.yml "$@"
}

trap 'compose --profile k6 down --volumes >/dev/null 2>&1' EXIT

if ! compose up --detach --build --wait api; then
  compose logs api >&2
  exit 1
fi

# Fora de um terminal (CI), a barra de progresso vira centenas de linhas de log.
quiet=""
[ -t 1 ] || quiet="--quiet"

compose run --rm k6 run $quiet "/load-tests/$profile.js"
