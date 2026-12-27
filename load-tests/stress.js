// Estresse: passa de propósito do que a API aguenta e depois volta ao normal.
// Sob pressão ela pode ficar lenta, mas não pode errar nem cair, e precisa
// voltar às metas quando o pico passa.
import { EXPECTED_RPS, P95_MS } from "./lib/config.js";
import { seedUsers } from "./lib/api.js";

export { login, register } from "./lib/api.js";

const PEAK_FACTOR = Number(__ENV.PEAK_FACTOR || 6);

const peak = (endpoint, maxVUs) => ({
  executor: "ramping-arrival-rate",
  exec: endpoint,
  startRate: EXPECTED_RPS[endpoint],
  timeUnit: "1s",
  stages: [
    { duration: "30s", target: EXPECTED_RPS[endpoint] * PEAK_FACTOR },
    { duration: "1m", target: EXPECTED_RPS[endpoint] * PEAK_FACTOR },
  ],
  preAllocatedVUs: maxVUs,
  maxVUs,
});

const recovery = (endpoint) => ({
  executor: "constant-arrival-rate",
  exec: endpoint,
  // 90s de pico mais 30s para a fila esvaziar.
  startTime: "2m",
  rate: EXPECTED_RPS[endpoint],
  timeUnit: "1s",
  duration: "1m",
  preAllocatedVUs: 20,
  maxVUs: 100,
});

export const options = {
  scenarios: {
    // O teto de VUs limita quantas requisições esperam ao mesmo tempo. Acima
    // dele o k6 descarta iterações, o que é esperado nesta fase.
    peak_login: peak("login", 150),
    peak_register: peak("register", 30),
    recovery_login: recovery("login"),
    recovery_register: recovery("register"),
  },
  thresholds: {
    checks: ["rate>0.99"],
    "http_req_duration{scenario:peak_login}": ["max<30000"],
    "http_req_duration{scenario:recovery_login}": [`p(95)<${P95_MS.login}`],
    "http_req_duration{scenario:recovery_register}": [`p(95)<${P95_MS.register}`],
  },
};

export const setup = seedUsers;
