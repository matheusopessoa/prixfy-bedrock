import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const WEB_PORT = 3100;
const API_PORT = 3433;
const webUrl = `http://localhost:${WEB_PORT}`;
const apiUrl = `http://localhost:${API_PORT}`;

// Os dois servidores rodam o build de produção. O banco e a caixa de e-mail vêm
// do docker-compose.test.yml; o banco é separado do que o Vitest limpa.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: webUrl,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  webServer: [
    {
      name: "api",
      command: "pnpm db:generate && pnpm build && pnpm start",
      cwd: path.join(__dirname, "../api"),
      url: `${apiUrl}/api/health`,
      timeout: 120_000,
      env: {
        NODE_ENV: "test",
        PORT: String(API_PORT),
        DATABASE_URL: "postgresql://test:test@localhost:5433/feedback_e2e_test?schema=public",
        JWT_SIGN_SECRET: "e2e-jwt-secret",
        EMAIL_BINDEX_SECRET: "e2e-bindex-secret",
        SMTP_URL: "smtp://localhost:1026",
        MAIL_FROM: "Bedrock <no-reply@bedrock.test>",
        WEB_URL: webUrl,
        API_RATE_LIMIT_MAX: "100000",
        AUTH_RATE_LIMIT_MAX: "1000",
      },
    },
    {
      name: "web",
      command: "pnpm build && pnpm start:standalone",
      url: `${webUrl}/login`,
      timeout: 180_000,
      env: {
        NODE_ENV: "production",
        PORT: String(WEB_PORT),
        API_URL: apiUrl,
      },
    },
  ],
});
