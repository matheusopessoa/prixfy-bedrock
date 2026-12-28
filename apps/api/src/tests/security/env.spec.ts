import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const strong = "a".repeat(32);

async function loadEnv(jwt: string, bindex: string) {
  vi.stubEnv("JWT_SIGN_SECRET", jwt);
  vi.stubEnv("EMAIL_BINDEX_SECRET", bindex);
  return import("../../config/env.js");
}

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "prod");
  vi.stubEnv("WEB_URL", "https://app.example.com");
  vi.stubEnv("SMTP_URL", "smtp://smtp.example.com:587");
  vi.stubEnv("MAIL_FROM", "nao-responda@example.com");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("segredos em produção", () => {
  it("recusa segredo curto", async () => {
    await expect(loadEnv("curto", strong)).rejects.toThrow(/JWT_SIGN_SECRET/);
  });

  it("recusa o mesmo valor nos dois", async () => {
    await expect(loadEnv(strong, strong)).rejects.toThrow(/EMAIL_BINDEX_SECRET/);
  });

  it("aceita segredos longos e diferentes", async () => {
    await expect(loadEnv(strong, "b".repeat(32))).resolves.toBeDefined();
  });
});
