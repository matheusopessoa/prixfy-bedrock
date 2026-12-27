// Metas de latência no percentil 95, em milissegundos, para a API com 1 CPU.
// Valem para a carga esperada (load.js) e para a recuperação (stress.js).
export const P95_MS = {
  login: 400,
  register: 400,
  health: 200,
};

// Tráfego esperado, em requisições por segundo. Ajuste ao tráfego real do
// produto quando houver medição: hoje é uma estimativa.
export const EXPECTED_RPS = {
  login: 5,
  register: 1,
  health: 1,
};

const LOCAL_HOSTS = ["api", "localhost", "127.0.0.1", "host.docker.internal"];

function resolveBaseUrl() {
  const url = (__ENV.BASE_URL || "http://localhost:3333").replace(/\/+$/, "");
  const host = url.replace(/^https?:\/\//, "").split(/[/:]/)[0];

  // Os cenários criam usuários e saturam a CPU, então um host remoto só é
  // aceito quando digitado de novo, por inteiro, em ALLOW_REMOTE_HOST.
  if (!LOCAL_HOSTS.includes(host) && __ENV.ALLOW_REMOTE_HOST !== host) {
    throw new Error(
      `Recusando gerar carga em "${host}". Se for um ambiente de teste, defina ALLOW_REMOTE_HOST=${host}`,
    );
  }

  return url;
}

export const BASE_URL = resolveBaseUrl();
