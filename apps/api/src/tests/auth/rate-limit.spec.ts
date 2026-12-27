import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import type { app as App } from "../../app.js";

const LIMIT = 3;

let app: typeof App;

// O limite é lido do ambiente quando os módulos carregam, então cada teste
// importa um app novo, com o contador zerado.
beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("AUTH_RATE_LIMIT_MAX", String(LIMIT));
  vi.stubEnv("TRUST_PROXY", "10.0.0.1");
  ({ app } = await import("../../app.js"));
});

afterEach(async () => {
  await app.close();
  const { prisma } = await import("../../utils/prisma.js");
  await prisma.$disconnect();
  vi.unstubAllEnvs();
});

async function attempt(options: { remoteAddress?: string; forwardedFor?: string } = {}) {
  return app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { email: "ninguem@teste.com", password: "senha12345" },
    remoteAddress: options.remoteAddress ?? "192.0.2.1",
    ...(options.forwardedFor && { headers: { "x-forwarded-for": options.forwardedFor } }),
  });
}

async function exhaust(options?: Parameters<typeof attempt>[0]) {
  for (let i = 0; i < LIMIT; i++) {
    expect((await attempt(options)).statusCode).toBe(401);
  }
}

describe("limite de tentativas de login", () => {
  it("responde 429 com Retry-After ao passar do limite", async () => {
    await exhaust();

    const response = await attempt();

    expect(response.statusCode).toBe(429);
    expect(response.headers["retry-after"]).toBeDefined();
  });

  it("conta cada IP separadamente", async () => {
    await exhaust();

    expect((await attempt({ remoteAddress: "192.0.2.2" })).statusCode).toBe(401);
  });

  it("não deixa burlar o limite forjando X-Forwarded-For", async () => {
    await exhaust();

    expect((await attempt({ forwardedFor: "198.51.100.7" })).statusCode).toBe(429);
  });

  it("usa o IP informado pelo proxy confiável", async () => {
    const proxy = "10.0.0.1";
    await exhaust({ remoteAddress: proxy, forwardedFor: "198.51.100.1" });

    const sameClient = await attempt({ remoteAddress: proxy, forwardedFor: "198.51.100.1" });
    const otherClient = await attempt({ remoteAddress: proxy, forwardedFor: "198.51.100.2" });
    expect([sameClient.statusCode, otherClient.statusCode]).toEqual([429, 401]);
  });

  it("não limita as rotas que não recebem senha", async () => {
    for (let i = 0; i <= LIMIT; i++) {
      const response = await app.inject({ method: "GET", url: "/api/health" });
      expect(response.statusCode).toBe(200);
    }
  });
});
