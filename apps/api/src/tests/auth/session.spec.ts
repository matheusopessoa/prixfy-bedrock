import { describe, it, expect } from "vitest";
import { app } from "../../app.js";
import { prisma } from "../../utils/prisma.js";

const user = { email: "sessao@teste.com", password: "senha12345", name: "Sessão" };

type Response = Awaited<ReturnType<typeof login>>;

async function login() {
  return app.inject({ method: "POST", url: "/api/auth/login", payload: user });
}

async function registerAndLogin() {
  await app.inject({ method: "POST", url: "/api/auth/register", payload: user });
  return login();
}

function refreshCookie(response: Response): string {
  const cookie = response.cookies.find(({ name }) => name === "refresh_token");
  if (!cookie) throw new Error("Resposta sem o cookie refresh_token");
  return cookie.value;
}

async function post(path: "refresh" | "logout", token?: string) {
  return app.inject({
    method: "POST",
    url: `/api/auth/${path}`,
    ...(token !== undefined && { cookies: { refresh_token: token } }),
  });
}

async function me(accessToken?: string) {
  return app.inject({
    method: "GET",
    url: "/api/auth/me",
    ...(accessToken !== undefined && { headers: { authorization: `Bearer ${accessToken}` } }),
  });
}

/** Simula o fim da janela de tolerância para abas simultâneas. */
async function endGracePeriod() {
  await prisma.session.updateMany({ data: { rotatedAt: new Date(Date.now() - 60_000) } });
}

describe("POST /api/auth/refresh", () => {
  it("troca o refresh token e devolve um access token que funciona", async () => {
    const token = refreshCookie(await registerAndLogin());

    const response = await post("refresh", token);

    expect(response.statusCode).toBe(200);
    expect(refreshCookie(response)).not.toBe(token);
    expect((await me(response.json().accessToken)).statusCode).toBe(200);
  });

  it("guarda no banco só o hash do token", async () => {
    const token = refreshCookie(await registerAndLogin());

    const session = await prisma.session.findFirstOrThrow();

    expect(token).not.toContain(session.refreshTokenHash);
    expect(JSON.stringify(session)).not.toContain(token.split(".")[1]);
  });

  it("aceita duas renovações simultâneas com o mesmo token", async () => {
    const token = refreshCookie(await registerAndLogin());

    const responses = await Promise.all([post("refresh", token), post("refresh", token)]);

    expect(responses.map(({ statusCode }) => statusCode)).toEqual([200, 200]);
    // Só uma delas troca o cookie: a outra sobrescreveria o token válido.
    expect(responses.filter(({ cookies }) => cookies.length > 0)).toHaveLength(1);
  });

  it("encerra a sessão quando um token já trocado reaparece", async () => {
    const stolen = refreshCookie(await registerAndLogin());
    const current = refreshCookie(await post("refresh", stolen));
    await endGracePeriod();

    expect((await post("refresh", stolen)).statusCode).toBe(401);
    expect((await post("refresh", current)).statusCode).toBe(401);
  });

  it("reconhece o reuso de tokens de várias trocas atrás", async () => {
    const oldest = refreshCookie(await registerAndLogin());
    const second = refreshCookie(await post("refresh", oldest));
    const current = refreshCookie(await post("refresh", second));

    expect((await post("refresh", oldest)).statusCode).toBe(401);
    expect((await post("refresh", current)).statusCode).toBe(401);
  });

  it("recusa sessão expirada", async () => {
    const token = refreshCookie(await registerAndLogin());
    await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1) } });

    expect((await post("refresh", token)).statusCode).toBe(401);
  });

  it.each([undefined, "", "lixo", "a.b", "a.b.c"])("recusa o cookie %j", async (token) => {
    expect((await post("refresh", token)).statusCode).toBe(401);
  });
});

describe("POST /api/auth/logout", () => {
  it("encerra a sessão e apaga o cookie", async () => {
    const token = refreshCookie(await registerAndLogin());

    const response = await post("logout", token);

    expect(response.statusCode).toBe(204);
    expect(refreshCookie(response)).toBe("");
    expect((await post("refresh", token)).statusCode).toBe(401);
  });

  it("não encerra as sessões de outros dispositivos", async () => {
    const first = refreshCookie(await registerAndLogin());
    const second = refreshCookie(await login());

    await post("logout", first);

    expect((await post("refresh", second)).statusCode).toBe(200);
  });

  it("não encerra uma sessão para quem só conhece o id dela", async () => {
    const token = refreshCookie(await registerAndLogin());

    await post("logout", `${token.split(".")[0]}.segredo-errado`);

    expect((await post("refresh", token)).statusCode).toBe(200);
  });

  it("responde 204 mesmo sem sessão", async () => {
    expect((await post("logout")).statusCode).toBe(204);
  });
});

describe("GET /api/auth/me", () => {
  it("devolve o usuário logado, sem a senha", async () => {
    const { accessToken } = (await registerAndLogin()).json();

    const response = await me(accessToken);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ email: user.email, name: user.name });
    expect(response.json()).not.toHaveProperty("password");
  });

  it("recusa requisição sem token", async () => {
    expect((await me()).statusCode).toBe(401);
  });

  it("recusa token adulterado", async () => {
    const { accessToken } = (await registerAndLogin()).json();

    expect((await me(`${accessToken}x`)).statusCode).toBe(401);
  });
});
