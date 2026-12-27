#!/usr/bin/env bash
# Roda no servidor, chamado pelo deploy.sh. Ativa uma versão já enviada e, se ela
# não responder, volta para a anterior.
# Uso, a partir de qualquer pasta: ~/app/releases/<tag>/activate.sh <tag>
set -euo pipefail

tag=$1
root=$(cd "$(dirname "$0")/../.." && pwd)
cd "$root"

keep=5
export COMPOSE_PROGRESS=quiet

[ -f .env ] || { echo "falta o arquivo $root/.env" >&2; exit 1; }

exec 9>.lock
flock -w 600 9 || { echo "outro deploy está em andamento" >&2; exit 1; }

previous=$(cat .current 2>/dev/null || true)

# compose <tag> <argumentos>
compose() {
  local release=$1
  shift
  # O IMAGE_TAG do ambiente vence o do .env.
  IMAGE_TAG=$release docker compose --env-file .env \
    -f "releases/$release/docker-compose.yml" \
    -f "releases/$release/docker-compose.prod.yml" "$@"
}

domain() {
  compose "$1" config --format json |
    sed -n 's/^ *"DOMAIN": "\(.*\)",\{0,1\}$/\1/p' | head -1
}

# Sobe a versão, espera os healthchecks e confere a API por fora, em HTTPS.
# O primeiro certificado leva alguns segundos para ser emitido.
start() {
  local site
  site=$(domain "$1")
  compose "$1" up -d --wait --wait-timeout 180 --remove-orphans &&
    curl --fail --silent --show-error --output /dev/null --max-time 5 \
      --retry 24 --retry-delay 5 --retry-all-errors \
      --resolve "$site:443:127.0.0.1" "https://$site/api/health"
}

# Nada muda no ar até aqui: variável faltando, imagem inexistente ou erro no
# nginx param o deploy antes da troca.
compose "$tag" config --quiet
compose "$tag" pull --quiet
compose "$tag" run --rm --no-deps -T nginx nginx -t

if ! start "$tag"; then
  echo "a versão $tag não respondeu" >&2
  compose "$tag" ps -a >&2 || true
  compose "$tag" logs --tail 50 >&2 || true
  if [ -n "$previous" ] && [ "$previous" != "$tag" ]; then
    echo "voltando para $previous" >&2
    if start "$previous"; then
      echo "a versão $previous voltou ao ar" >&2
    else
      echo "a versão $previous também não respondeu" >&2
    fi
  fi
  exit 1
fi

echo "$tag" >.current
touch "releases/$tag"
echo "$tag no ar"

# Guarda as últimas versões para poder voltar; apaga o resto, com as imagens.
find releases -mindepth 1 -maxdepth 1 -type d -printf '%T@ %f\n' | sort -rn |
  tail -n "+$((keep + 1))" | cut -d' ' -f2 |
  while read -r old; do
    compose "$old" config --images 2>/dev/null | grep -F ":$old" |
      xargs -r docker image rm >/dev/null 2>&1 || true
    rm -rf "releases/${old:?}"
  done
