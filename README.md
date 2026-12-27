# prixfy-bedrock

Boilerplate full stack em monorepo pnpm:

- [`apps/api`](apps/api): API em Fastify, Prisma e PostgreSQL. As camadas estão descritas em [arquitetura.md](apps/api/docs/arquitetura.md).
- [`apps/web`](apps/web): front-end em Next.js, React e Tailwind.

## Requisitos

- Node 26
- pnpm 12 (`npm install -g pnpm@12`)
- Docker, para o banco de dados e para os testes da API

## Rodar tudo com Docker

```bash
cp .env.example .env   # preencha JWT_SIGN_SECRET e EMAIL_BINDEX_SECRET
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

O web fica em <http://localhost:3000> e a API em <http://localhost:3333/api/health>. As migrations rodam quando a API sobe.

## Rodar fora do Docker

```bash
pnpm install
cp .env.example .env                     # usado pelo banco no Docker
cp apps/api/.env.example apps/api/.env   # preencha os dois segredos
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db mail

pnpm --filter api db:generate
pnpm --filter api db:migrate
pnpm dev
```

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm dev` | API e web em modo de desenvolvimento |
| `pnpm build` | Build dos dois (antes, rode `pnpm --filter api db:generate`) |
| `pnpm lint` | Lint do web |
| `pnpm test` | Testes da API, em um Postgres só deles na porta 5433 |
| `pnpm --filter web test:e2e` | Testes e2e com Playwright, em navegador de verdade (na primeira vez, rode antes `pnpm --filter web exec playwright install chromium`) |
| `pnpm --filter api db:studio` | Prisma Studio |

## Autenticação

Cadastro, login, logout e recuperação de senha, com as telas em `/register`, `/login` e `/forgot-password`.

- **Access token**: JWT de 15 minutos, enviado em `Authorization: Bearer`. O web guarda só em memória.
- **Refresh token**: vai em cookie `httpOnly`, vale 7 dias e é trocado a cada uso. Se um token já trocado reaparece, a sessão é encerrada.
- **Recuperação de senha**: link de uso único por e-mail, válido por 30 minutos. Trocar a senha encerra todas as sessões. Em desenvolvimento, os e-mails chegam em <http://localhost:8025>.
- **Limite de tentativas**: 10 por minuto, por IP e por rota (`AUTH_RATE_LIMIT_MAX` e `AUTH_RATE_LIMIT_WINDOW_MS`). A contagem fica na memória de cada instância da API; com mais de uma, configure um Redis em `apps/api/src/config/rate-limit.ts`.

Para proteger uma rota da API, use `{ onRequest: authenticate }`. No web, `useAuth()` traz o usuário e o `authFetch`, que renova o token quando precisa.

## Produção

O site precisa de HTTPS: em produção o cookie do refresh token é `Secure`, e sem HTTPS o navegador o descarta e a sessão se perde ao recarregar a página.

`docker-compose.prod.yml` usa as imagens publicadas no GHCR e coloca um nginx na porta 80, que envia `/api/` para a API e o resto para o web. No `.env` do servidor, preencha `DATABASE_URL`, `JWT_SIGN_SECRET`, `EMAIL_BINDEX_SECRET`, `CORS_ALLOWED_ORIGINS`, `WEB_URL`, `SMTP_URL`, `MAIL_FROM` e `IMAGE_TAG`. Sem elas o compose não sobe; só `IMAGE_TAG` tem padrão (`main`).

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

As migrations rodam quando a API sobe. Para voltar uma versão, repita os comandos com a `IMAGE_TAG` anterior. Isso não desfaz migrations.

## CI

Todo PR roda build e testes da API, testes e2e, lint e build do web e `pnpm audit`. O Dependabot abre PRs semanais de atualização.

## CD

O workflow [`cd.yml`](.github/workflows/cd.yml) constrói as imagens da API e do web, sobe cada uma e confere se ela responde. Em PR ele para aí. Fora de PR, só publica depois que o CI passa:

| Evento | Tags publicadas |
|---|---|
| Push na `main` | `main` e `sha-<commit>` |
| Tag `v1.2.3` | `1.2.3`, `1.2`, `latest` e `sha-<commit>` |

O deploy em um servidor ainda não é automático.
