import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { app as App } from "../../app.js";

let app: typeof App;

// O limite é lido do ambiente quando os módulos carregam.
beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("API_RATE_LIMIT_MAX", "2");
  ({ app } = await import("../../app.js"));
});

afterEach(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

it("limita por IP as rotas sem limite próprio, menos o healthcheck", async () => {
  const refresh = async () => (await app.inject({ method: "POST", url: "/api/auth/refresh" })).statusCode;

  expect(await refresh()).toBe(401);
  expect(await refresh()).toBe(401);
  expect(await refresh()).toBe(429);
  expect((await app.inject({ url: "/api/health" })).statusCode).toBe(200);
});
