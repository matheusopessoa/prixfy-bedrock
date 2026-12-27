// Limite: sobe o login em degraus até a latência estourar. O último degrau que
// passou é a capacidade. Este perfil termina em falha de propósito.
import { seedUsers } from "./lib/api.js";

export { login } from "./lib/api.js";

const STEP_RPS = Number(__ENV.STEP_RPS || 5);
const STEPS = Number(__ENV.STEPS || 12);
const STEP_SECONDS = 30;
const LIMIT_P95_MS = 1000;

const scenarios = {};
const thresholds = {};

for (let i = 1; i <= STEPS; i++) {
  const rate = i * STEP_RPS;
  const name = `login_${String(rate).padStart(3, "0")}_rps`;

  scenarios[name] = {
    executor: "constant-arrival-rate",
    exec: "login",
    startTime: `${(i - 1) * STEP_SECONDS}s`,
    rate,
    timeUnit: "1s",
    duration: `${STEP_SECONDS}s`,
    preAllocatedVUs: 50,
    maxVUs: 300,
  };
  thresholds[`http_req_duration{scenario:${name}}`] = [
    { threshold: `p(95)<${LIMIT_P95_MS}`, abortOnFail: true },
  ];
}

export const options = { scenarios, thresholds };

export const setup = seedUsers;
