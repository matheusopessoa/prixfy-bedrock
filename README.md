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
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db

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
| `pnpm --filter api db:studio` | Prisma Studio |

## Produção

`docker-compose.prod.yml` coloca um nginx na porta 80, que envia `/api/` para a API e o resto para o web. O endereço do banco nesse arquivo ainda é um exemplo e precisa ser trocado.

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

## CI

Todo PR roda build e testes da API, lint e build do web e `pnpm audit`. O Dependabot abre PRs semanais de atualização.
