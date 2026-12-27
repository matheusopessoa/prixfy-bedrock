import { expect, test } from "@playwright/test";
import { expectLoggedInAs, login, newUser, register, resetLinkFor } from "./helpers";

test("cadastra, entra direto e continua logado ao recarregar", async ({ page }) => {
  const user = newUser();

  await register(page, user);
  await expectLoggedInAs(page, user);

  await page.reload();
  await expectLoggedInAs(page, user);
});

test("sai e volta a entrar", async ({ page }) => {
  const user = newUser();
  await register(page, user);

  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/login");

  // A sessão acabou de verdade: a página protegida não abre mais.
  await page.goto("/");
  await expect(page).toHaveURL("/login");

  await login(page, user);
  await expectLoggedInAs(page, user);
});

test("manda para o login quem abre a página inicial sem sessão", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveURL("/login");
});

test("manda para a página inicial quem já está logado e abre o login", async ({ page }) => {
  const user = newUser();
  await register(page, user);
  await expectLoggedInAs(page, user);

  await page.goto("/login");

  await expectLoggedInAs(page, user);
});

test("não entra com a senha errada", async ({ page, browser }) => {
  const user = newUser();
  await register(page, user);
  await expectLoggedInAs(page, user);

  const visitor = await browser.newPage();
  await login(visitor, { ...user, password: "senhaErrada123" });

  await expect(visitor.getByRole("alert").filter({ hasText: "E-mail ou senha incorretos." })).toBeVisible();
  await expect(visitor).toHaveURL("/login");
  await visitor.close();
});

test("avisa quando o e-mail já tem conta", async ({ page, browser }) => {
  const user = newUser();
  await register(page, user);
  await expectLoggedInAs(page, user);

  const visitor = await browser.newPage();
  await register(visitor, user);

  await expect(visitor.getByText("Já existe uma conta com esse e-mail.")).toBeVisible();
  await visitor.close();
});

test("renova a sessão sozinho quando o access token expira", async ({ page }) => {
  const user = newUser();
  await register(page, user);
  await expectLoggedInAs(page, user);

  // Simula a expiração: a primeira chamada autenticada é recusada.
  await page.route("**/api/auth/me", (route) => route.fulfill({ status: 401 }), { times: 1 });
  const refreshes: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/auth/refresh")) refreshes.push(request.url());
  });
  await page.reload();

  await expectLoggedInAs(page, user);
  // Uma ao abrir a página e outra depois da recusa.
  expect(refreshes).toHaveLength(2);
});

test("avisa quando há tentativas demais", async ({ page }) => {
  await page.route("**/api/auth/login", (route) => route.fulfill({ status: 429 }));

  await login(page, newUser());

  await expect(page.getByText("Muitas tentativas.")).toBeVisible();
});

test("não guarda tokens onde o JavaScript da página alcança", async ({ page, context }) => {
  const user = newUser();
  await register(page, user);
  await expectLoggedInAs(page, user);

  const reachable = await page.evaluate(() => ({
    cookie: document.cookie,
    local: localStorage.length,
    session: sessionStorage.length,
  }));
  const cookies = await context.cookies(`${new URL(page.url()).origin}/api/auth`);

  expect(reachable).toEqual({ cookie: "", local: 0, session: 0 });
  expect(cookies).toMatchObject([{ name: "refresh_token", httpOnly: true, sameSite: "Strict" }]);
});

test("recupera a senha pelo link do e-mail", async ({ page, browser }) => {
  const user = newUser();
  const newPassword = "novaSenha123";
  await register(page, user);
  await expectLoggedInAs(page, user);

  const visitor = await browser.newPage();
  await visitor.goto("/login");
  await visitor.getByRole("link", { name: "Esqueci minha senha" }).click();
  // O login também tem um campo de e-mail: preenchê-lo antes da troca de tela
  // deixaria o deste formulário vazio.
  await expect(visitor.getByRole("heading", { name: "Recuperar senha" })).toBeVisible();
  await visitor.getByLabel("E-mail").fill(user.email);
  await visitor.getByRole("button", { name: "Enviar link" }).click();
  await expect(visitor.getByRole("status")).toContainText(user.email);

  const link = await resetLinkFor(user.email);
  await visitor.goto(link);
  await visitor.getByLabel("Nova senha").fill(newPassword);
  await visitor.getByRole("button", { name: "Salvar nova senha" }).click();
  await visitor.getByRole("link", { name: "Entrar com a nova senha" }).click();

  await login(visitor, { ...user, password: newPassword });
  await expectLoggedInAs(visitor, user);

  // A troca encerrou a sessão que estava aberta no outro navegador.
  await page.reload();
  await expect(page).toHaveURL("/login");

  // O link não funciona de novo.
  await visitor.goto(link);
  await visitor.getByLabel("Nova senha").fill("maisUmaSenha123");
  await visitor.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(visitor.getByText("Este link expirou ou já foi usado.")).toBeVisible();
  await visitor.close();
});

test("avisa quando o link de redefinição está incompleto", async ({ page }) => {
  await page.goto("/reset-password");

  await expect(page.getByText("Este link está incompleto.")).toBeVisible();
});
