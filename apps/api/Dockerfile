# ==========================================
# ESTÁGIO 1: Builder
# ==========================================
FROM node:26-alpine AS builder

# As imagens do Node não trazem mais o corepack desde a versão 25.
RUN npm install -g pnpm@12.31.0

WORKDIR /repo

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/

RUN pnpm install --frozen-lockfile --filter api...

COPY apps/api ./apps/api

WORKDIR /repo/apps/api

RUN pnpm prisma generate

RUN pnpm build

# ==========================================
# ESTÁGIO 2: Runner
# ==========================================
FROM node:26-alpine AS runner

WORKDIR /repo/apps/api

# Sem isto, esquecer a variável subiria a API em modo dev, com CORS aberto.
ENV NODE_ENV=prod

COPY --from=builder /repo/node_modules /repo/node_modules
COPY --from=builder /repo/apps/api/node_modules ./node_modules
COPY --from=builder /repo/apps/api/package.json ./
COPY --from=builder /repo/apps/api/dist ./dist
COPY --from=builder /repo/apps/api/prisma ./prisma
COPY --from=builder /repo/apps/api/prisma.config.ts ./

# Usuário sem privilégios que já vem na imagem do Node.
USER node

EXPOSE 3333

# Mesmo comando do script "start", com exec: o Node recebe o sinal de parada
# direto, em vez de esperar o Docker matar o container a cada deploy.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/server.js"]
