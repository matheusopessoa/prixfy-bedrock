import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

const MAILPIT_URL = "http://localhost:8026";

export interface TestUser {
  name: string;
  email: string;
  password: string;
}

/** Cada teste usa um usuário próprio, para rodarem em paralelo no mesmo banco. */
export function newUser(): TestUser {
  return { name: "Maria Teste", email: `${randomUUID()}@e2e.test`, password: "senha12345" };
}

export async function register(page: Page, user: TestUser) {
  await page.goto("/register");
  await page.getByLabel("Nome").fill(user.name);
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha").fill(user.password);
  await page.getByRole("button", { name: "Criar conta" }).click();
}

export async function login(page: Page, { email, password }: Omit<TestUser, "name">) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

export async function expectLoggedInAs(page: Page, user: TestUser) {
  await expect(page.getByRole("heading", { name: `Olá, ${user.name}` })).toBeVisible();
  await expect(page.getByText(user.email)).toBeVisible();
}

/** Espera o e-mail de redefinição chegar e devolve o link que ele traz. */
export async function resetLinkFor(email: string): Promise<string> {
  let link: string | undefined;

  await expect(async () => {
    const query = encodeURIComponent(`to:"${email}"`);
    const search = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    expect(messages).toHaveLength(1);

    const message = await fetch(`${MAILPIT_URL}/api/v1/message/${messages[0].ID}`);
    const { Text } = (await message.json()) as { Text: string };
    link = Text.match(/https?:\S+/)?.[0];
    expect(link).toBeDefined();
  }).toPass({ timeout: 10_000 });

  return link!;
}
