# Testes de carga

Cenários [k6](https://grafana.com/docs/k6/latest/) para login e cadastro. Só é preciso ter o Docker:

```sh
load-tests/run.sh smoke
```

O script sobe uma API e um banco só para o teste, sem publicar portas, e apaga tudo no fim. O ambiente
de dev não é tocado.

| Perfil | Duração | O que responde |
| --- | --- | --- |
| `smoke` | 5 s | Os cenários e a API funcionam? Roda no CI em cada PR que toca a API. |
| `load` | 3 min | O tráfego esperado cabe nas metas de latência? |
| `stress` | 3 min | Com 6 vezes o esperado, a API segue sem erros e volta às metas depois do pico? |
| `limit` | até 6 min | Quantos logins por segundo a API aguenta? |

O `limit` sobe em degraus e para quando o p95 passa de 1 s. Ele **termina em falha de propósito**: a
capacidade é o último degrau aprovado antes do ✗. Os degraus com `p(95)=0s` não chegaram a rodar.

Todos os perfis também rodam pelo GitHub, em Actions > Testes de carga > Run workflow. Lá os tempos
variam com a máquina sorteada, então compare latências só entre execuções na mesma máquina.

## Metas

Ficam em [`lib/config.js`](lib/config.js), junto com o tráfego esperado, que hoje é uma estimativa.

| Rota | Tráfego esperado | Meta (p95) |
| --- | --- | --- |
| `POST /api/auth/login` | 5 por segundo | 400 ms |
| `POST /api/auth/register` | 1 por segundo | 400 ms |
| `GET /api/health` | 1 por segundo | 200 ms |

## Ajustes

Variáveis de ambiente aceitas pelo `run.sh`:

| Variável | Padrão | Perfil |
| --- | --- | --- |
| `LOAD_API_CPUS` | `1` | todos |
| `DURATION` | `3m` | `load` |
| `PEAK_FACTOR` | `6` | `stress` |
| `STEP_RPS`, `STEPS` | `5`, `12` | `limit` |

## Contra um ambiente de teste remoto

Com o k6 instalado, repita o host em `ALLOW_REMOTE_HOST`. Sem isso o teste se recusa a rodar. Nunca
aponte para produção: os cenários criam usuários e saturam a CPU.

```sh
k6 run -e BASE_URL=https://api.staging.exemplo.com -e ALLOW_REMOTE_HOST=api.staging.exemplo.com load-tests/load.js
```

O ambiente remoto precisa de um `AUTH_RATE_LIMIT_MAX` alto, porque toda a carga sai de um único IP.
