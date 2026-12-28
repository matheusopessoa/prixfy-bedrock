import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { app } from "../../app.js";
import { mailer } from "../../utils/mailer.js";
import { prisma } from "../../utils/prisma.js";

const user = { email: "reset@teste.com", password: "senha12345", name: "Reset" };
const newPassword = "novaSenha123";

const send = vi.spyOn(mailer, "send");

async function post(path: string, payload: Record<string, unknown>) {
  return app.inject({ method: "POST", url: `/api/auth/${path}`, payload });
}

/** Pede a redefinição e devolve o token do link enviado por e-mail. */
async function requestToken(): Promise<string> {
  const sent = send.mock.calls.length;
  await post("forgot-password", { email: user.email });
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(sent + 1));

  const link = send.mock.lastCall?.[0].text.match(/https?:\S+/)?.[0];
  const token = link && new URL(link).searchParams.get("token");
  if (!token) throw new Error("E-mail sem o link de redefinição");
  return token;
}

beforeEach(async () => {
  send.mockResolvedValue();
  await post("register", user);
});

afterEach(() => {
  send.mockReset();
});

describe("POST /api/auth/forgot-password", () => {
  it("envia o link para o e-mail cadastrado", async () => {
    await requestToken();

    expect(send.mock.lastCall?.[0].to).toBe(user.email);
  });

  it("responde igual para e-mail sem conta, sem enviar nada", async () => {
    const unknown = await post("forgot-password", { email: "ninguem@teste.com" });
    const known = await post("forgot-password", { email: user.email });
    await vi.waitFor(() => expect(send).toHaveBeenCalled());

    expect(unknown.statusCode).toBe(202);
    expect([known.statusCode, known.body]).toEqual([unknown.statusCode, unknown.body]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("não expõe falha no envio do e-mail", async () => {
    send.mockRejectedValue(new Error("SMTP fora do ar"));

    expect((await post("forgot-password", { email: user.email })).statusCode).toBe(202);
    await vi.waitFor(() => expect(send).toHaveBeenCalled());
  });
});

describe("POST /api/auth/reset-password", () => {
  it("troca a senha: a nova entra e a antiga não", async () => {
    const token = await requestToken();

    expect((await post("reset-password", { token, password: newPassword })).statusCode).toBe(204);

    const withNew = await post("login", { email: user.email, password: newPassword });
    const withOld = await post("login", { email: user.email, password: user.password });
    expect([withNew.statusCode, withOld.statusCode]).toEqual([200, 401]);
  });

  it("encerra todas as sessões abertas", async () => {
    await post("login", user);
    const token = await requestToken();

    await post("reset-password", { token, password: newPassword });

    expect(await prisma.session.count()).toBe(0);
  });

  it("aceita cada link uma única vez, mesmo em requisições simultâneas", async () => {
    const token = await requestToken();

    const responses = await Promise.all([
      post("reset-password", { token, password: newPassword }),
      post("reset-password", { token, password: "outraSenha123" }),
    ]);

    expect(responses.map(({ statusCode }) => statusCode).sort()).toEqual([204, 400]);
  });

  it("invalida o link anterior quando outro é pedido", async () => {
    const first = await requestToken();
    // Passa o intervalo mínimo entre dois e-mails.
    await prisma.passwordResetToken.updateMany({ data: { createdAt: new Date(Date.now() - 5 * 60_000) } });
    const second = await requestToken();

    const withFirst = await post("reset-password", { token: first, password: newPassword });
    const withSecond = await post("reset-password", { token: second, password: newPassword });
    expect([withFirst.statusCode, withSecond.statusCode]).toEqual([400, 204]);
  });

  it("recusa link expirado", async () => {
    const token = await requestToken();
    await prisma.passwordResetToken.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });

    expect((await post("reset-password", { token, password: newPassword })).statusCode).toBe(400);
  });

  it("recusa senha usada recentemente sem gastar o link", async () => {
    const token = await requestToken();

    const reused = await post("reset-password", { token, password: user.password });
    const fresh = await post("reset-password", { token, password: newPassword });
    expect([reused.statusCode, fresh.statusCode]).toEqual([422, 204]);
  });
});
