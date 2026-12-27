// Fumaça: confirma que os cenários e a API funcionam, sem medir desempenho.
import { seedUsers, login, register, health } from "./lib/api.js";

export const options = {
  vus: 1,
  iterations: 10,
  thresholds: {
    checks: ["rate==1"],
  },
};

export const setup = seedUsers;

export default function (data) {
  health();
  register(data);
  login(data);
}
