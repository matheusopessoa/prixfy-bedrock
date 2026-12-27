import http from "k6/http";
import exec from "k6/execution";
import { check } from "k6";
import { BASE_URL } from "./config.js";

const PASSWORD = "senha12345";
const SEED_USERS = 20;

function post(path, body, endpoint) {
  return http.post(`${BASE_URL}${path}`, JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
    tags: { endpoint },
  });
}

// Cria os usuários que o cenário de login usa. O runId evita colisão de e-mail
// quando o mesmo banco recebe mais de uma execução.
export function seedUsers() {
  const runId = Date.now().toString(36);
  const emails = [];

  for (let i = 0; i < SEED_USERS; i++) {
    const email = `seed-${runId}-${i}@example.com`;
    const response = post(
      "/api/auth/register",
      { email, password: PASSWORD, name: "Carga" },
      "seed",
    );

    if (response.status !== 201) {
      throw new Error(`Falha ao criar usuário de carga: ${response.status} ${response.body}`);
    }
    emails.push(email);
  }

  return { runId, emails };
}

export function login({ emails }) {
  const email = emails[exec.scenario.iterationInTest % emails.length];
  const response = post("/api/auth/login", { email, password: PASSWORD }, "login");

  check(response, {
    "login responde 200 com token": (r) => r.status === 200 && Boolean(r.json("accessToken")),
  });
}

export function register({ runId }) {
  const { name, iterationInTest } = exec.scenario;
  const response = post(
    "/api/auth/register",
    { email: `${name}-${runId}-${iterationInTest}@example.com`, password: PASSWORD, name: "Carga" },
    "register",
  );

  check(response, { "cadastro responde 201": (r) => r.status === 201 });
}

// Não usa banco nem bcrypt. Se esta rota fica lenta, o event loop está travado.
export function health() {
  const response = http.get(`${BASE_URL}/api/health`, { tags: { endpoint: "health" } });

  check(response, { "health responde 200": (r) => r.status === 200 });
}
