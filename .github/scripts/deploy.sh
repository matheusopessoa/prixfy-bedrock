#!/usr/bin/env bash
# Envia os arquivos de produção ao servidor por SSH e ativa a versão lá.
# Uso: .github/scripts/deploy.sh <tag das imagens>
set -euo pipefail

tag=$1
[[ $tag =~ ^[A-Za-z0-9._-]+$ ]] || { echo "tag inválida: $tag" >&2; exit 2; }

: "${DEPLOY_HOST:?}" "${DEPLOY_KNOWN_HOSTS:?}" "${DEPLOY_SSH_KEY:?}"
user=${DEPLOY_USER:-deploy}
port=${DEPLOY_PORT:-22}

cd "$(dirname "$0")/../.."

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
(umask 077 && printf '%s\n' "$DEPLOY_SSH_KEY" >"$tmp/key")
printf '%s\n' "$DEPLOY_KNOWN_HOSTS" >"$tmp/known_hosts"

remote() {
  ssh -i "$tmp/key" -p "$port" \
    -o BatchMode=yes -o IdentitiesOnly=yes \
    -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$tmp/known_hosts" \
    -o ConnectTimeout=15 -o ServerAliveInterval=15 \
    "$user@$DEPLOY_HOST" "$@"
}

release="app/releases/$tag"
tar -cz docker-compose.yml docker-compose.prod.yml nginx -C .github/scripts activate.sh |
  remote "mkdir -p $release && tar -xz -C $release"
remote "$release/activate.sh $tag"
