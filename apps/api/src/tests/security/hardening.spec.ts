import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../../app.js";
import { mailer } from "../../utils/mailer.js";
import { prisma } from "../../utils/prisma.js";

afterEach(() => {
  vi.restoreAllMocks();
});

const post = (path: string, payload: object) =>
  app.inject({ method: "POST", url: `/api/auth/${path}`, payload });

const user = { email: "alguem@teste.com", password: "senha12345", name: "Texto Livre" };

it("não deixa nenhuma resposta em cache", async () => {
  const { headers } = await app.inject({ url: "/api/auth/me" });

  expect(headers).toMatchObject({ "cache-control": "no-store", "x-content-type-options": "nosniff" });
});

describe("e-mail de redefinição de senha", () => {
  it("não leva o nome do cadastro e respeita o intervalo entre envios", async () => {
    const send = vi.spyOn(mailer, "send").mockResolvedValue();
    await post("register", user);

    await post("forgot-password", { email: user.email });
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    const { tokenHash } = await prisma.passwordResetToken.findFirstOrThrow();
    await post("forgot-password", { email: user.email });
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.lastCall?.[0].text).not.toContain(user.name);
    expect((await prisma.passwordResetToken.findFirstOrThrow()).tokenHash).toBe(tokenHash);
  });
});

describe("entradas inválidas", () => {
  it("recusa nome com caractere de controle ou longo demais", async () => {
    for (const name of [`a${String.fromCharCode(0)}b`, "a\nb", "a".repeat(101)]) {
      expect((await post("register", { ...user, name })).statusCode).toBe(400);
    }
  });

  it("recusa cookie de sessão com id malformado com 401", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      headers: { cookie: "refresh_token=a%00b.segredo" },
    });

    expect(response.statusCode).toBe(401);
  });
});
