#!/usr/bin/env bash
# Sobe uma imagem de produção e confere se ela responde e para direito.
# Uso: .github/scripts/smoke-test.sh <api|web> <imagem>
set -euo pipefail

app=$1
image=$2
net="smoke-$app-$$"
container="$net-app"
db="$net-db"

cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    docker logs "$container" 2>&1 | tail -50 || true
  fi
  docker rm -f "$container" "$db" >/dev/null 2>&1 || true
  docker network rm "$net" >/dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT

docker network create "$net" >/dev/null

case "$app" in
  api)
    port=3333
    path=/api/health
    docker run -d --name "$db" --network "$net" \
      -e POSTGRES_USER=smoke -e POSTGRES_PASSWORD=smoke -e POSTGRES_DB=smoke \
      postgres:18-alpine >/dev/null
    # -h 127.0.0.1: durante a inicialização o Postgres só atende pelo socket.
    for _ in $(seq 30); do
      docker exec "$db" pg_isready -h 127.0.0.1 -U smoke -d smoke >/dev/null 2>&1 && break
      sleep 1
    done
    # Valores de teste. Variável nova obrigatória na API precisa entrar aqui.
    env_args=(
      -e NODE_ENV=prod
      -e "DATABASE_URL=postgresql://smoke:smoke@$db:5432/smoke"
      -e JWT_SIGN_SECRET=smoke-test-jwt-secret-com-mais-de-32-caracteres
      -e EMAIL_BINDEX_SECRET=smoke-test-bindex-secret-com-mais-de-32-caracteres
      -e CORS_ALLOWED_ORIGINS=https://app.example.com
      -e WEB_URL=https://app.example.com
      -e SMTP_URL=smtp://smtp.example.com:587
      -e MAIL_FROM=nao-responda@example.com
    )
    ;;
  web)
    port=3000
    path=/
    env_args=()
    ;;
  *)
    echo "app desconhecida: $app" >&2
    exit 2
    ;;
esac

docker run -d --init --name "$container" --network "$net" \
  -p "127.0.0.1::$port" "${env_args[@]}" "$image" >/dev/null
address=$(docker port "$container" "$port/tcp" | head -1)

curl --fail --silent --show-error --output /dev/null \
  --retry 30 --retry-delay 1 --retry-all-errors --max-time 5 \
  "http://$address$path"
echo "$app respondeu em $path"

# 137 é SIGKILL: a aplicação ignorou o sinal e o Docker precisou matá-la.
docker stop --time 10 "$container" >/dev/null
code=$(docker inspect -f '{{.State.ExitCode}}' "$container")
if [ "$code" = 137 ]; then
  echo "$app não parou com SIGTERM" >&2
  exit 1
fi
echo "$app parou com SIGTERM (código $code)"
