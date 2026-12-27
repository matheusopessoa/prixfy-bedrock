// Carga: o tráfego esperado, sustentado. Falha se a latência passar das metas.
import { EXPECTED_RPS, P95_MS } from "./lib/config.js";
import { seedUsers } from "./lib/api.js";

export { login, register, health } from "./lib/api.js";

const DURATION = __ENV.DURATION || "3m";

const steady = (endpoint) => ({
  executor: "constant-arrival-rate",
  exec: endpoint,
  rate: EXPECTED_RPS[endpoint],
  timeUnit: "1s",
  duration: DURATION,
  preAllocatedVUs: 20,
  maxVUs: 100,
});

export const options = {
  scenarios: {
    login: steady("login"),
    register: steady("register"),
    health: steady("health"),
  },
  thresholds: {
    checks: ["rate>0.99"],
    dropped_iterations: ["count==0"],
    "http_req_duration{endpoint:login}": [`p(95)<${P95_MS.login}`],
    "http_req_duration{endpoint:register}": [`p(95)<${P95_MS.register}`],
    "http_req_duration{endpoint:health}": [`p(95)<${P95_MS.health}`],
  },
};

export const setup = seedUsers;
