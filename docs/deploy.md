# Deploy em um servidor (VPS)

Depois do preparo abaixo, todo merge na `main` que passa no CI vai para o servidor sozinho. O GitHub entra por SSH, baixa as imagens daquele commit, sobe e confere a API por HTTPS. Se ela não responder, a versão anterior volta. Cada deploy deixa o site fora do ar por alguns segundos.

## O que você precisa

- Um servidor Linux x86-64 com Docker e o plugin Compose ([instalação](https://docs.docker.com/engine/install/)), `curl` e `flock`.
- Um domínio com registro DNS do tipo A apontando para o IP do servidor. Só crie um registro AAAA (IPv6) depois de [ligar o IPv6 no Docker](https://docs.docker.com/engine/daemon/ipv6/): sem isso, todos os visitantes por IPv6 chegam com o mesmo IP e dividem os limites de tentativas.
- As portas 80 e 443 abertas para a internet, e a do SSH acessível para o GitHub Actions.

## 1. No servidor

Como root, crie o usuário do deploy:

```bash
useradd --create-home --shell /bin/bash deploy
usermod -aG docker deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh /home/deploy/app
```

Quem está no grupo `docker` tem, na prática, poder de root. Use este usuário só para o deploy.

Na sua máquina, gere uma chave exclusiva, sem senha:

```bash
ssh-keygen -t ed25519 -N '' -f deploy_key -C github-actions
```

Coloque o conteúdo de `deploy_key.pub` em `/home/deploy/.ssh/authorized_keys`, com dono `deploy` e permissão `600`.

Crie `/home/deploy/app/.env`, também com dono `deploy` e permissão `600`:

```bash
DOMAIN=app.exemplo.com
ACME_EMAIL=voce@exemplo.com

# Banco no próprio servidor. Para um banco externo, apague este bloco e troque
# a DATABASE_URL.
COMPOSE_PROFILES=db
POSTGRES_USER=app
POSTGRES_PASSWORD=
POSTGRES_DB=app
DATABASE_URL=postgresql://app:SENHA@db:5432/app

# Um valor diferente para cada: openssl rand -hex 32
JWT_SIGN_SECRET=
# Não troque depois de haver usuários: o login busca o e-mail por este índice.
EMAIL_BINDEX_SECRET=

CORS_ALLOWED_ORIGINS=https://app.exemplo.com
WEB_URL=https://app.exemplo.com
SMTP_URL=smtps://usuario:senha@host:465
MAIL_FROM=App <nao-responda@exemplo.com>
```

Gere a senha do banco com `openssl rand -hex 32` e repita o mesmo valor na `DATABASE_URL`.

O banco no servidor não tem backup automático. Configure um antes de guardar dados reais.

## 2. No GitHub

Em **Settings > Secrets and variables > Actions**, crie as variáveis do repositório (aba *Variables*):

| Variável | Valor |
|---|---|
| `DEPLOY_KNOWN_HOSTS` | Saída de `ssh-keyscan -t ed25519 IP_DO_SERVIDOR` (com `-p PORTA`, se não for a 22) |
| `DEPLOY_USER` | Opcional. O padrão é `deploy` |
| `DEPLOY_PORT` | Opcional. O padrão é `22` |
| `DEPLOY_HOST` | O mesmo IP usado no `ssh-keyscan`. Crie por último: é ela que liga o deploy |

E o segredo (aba *Secrets*):

| Segredo | Valor |
|---|---|
| `DEPLOY_SSH_KEY` | Conteúdo de `deploy_key`, a chave privada |

Confira a chave do `ssh-keyscan` com a que o servidor mostra em `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. Depois, apague `deploy_key` da sua máquina.

Para aprovar cada deploy à mão, exija revisores no ambiente `production`, em **Settings > Environments**.

## 3. Primeiro deploy

Faça um merge na `main` ou rode de novo o último workflow **CD** dela. O nginx pede o certificado ao Let's Encrypt nesse momento, então o DNS já precisa apontar para o servidor.

## Voltar uma versão

As últimas cinco versões ficam no servidor. Como `deploy`:

```bash
ls -t ~/app/releases
~/app/releases/sha-COMMIT/activate.sh sha-COMMIT
```

Isso não desfaz migrations. O próximo merge na `main` volta a publicar a versão mais nova.

## Ver os logs

```bash
docker logs --tail 100 -f prixfy-bedrock-api-1
```
