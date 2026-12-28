import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { InvalidEnvironmentError } from "../utils/errors.js";

config({
  path: fileURLToPath(new URL("../../.env", import.meta.url)),
  quiet: true,
});

const MIN_SECRET_LENGTH = 32;

// O compose repassa variáveis não definidas como string vazia.
const optionalString = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z
  .object({
    NODE_ENV: z.enum(["dev", "test", "prod"]).default("dev"),

    PORT: z.coerce.number().int().positive().default(3333),

    // IPs ou CIDRs dos proxies (separados por vírgula) cujo X-Forwarded-For é
    // confiável. Vazio ignora o cabeçalho, que qualquer cliente pode forjar.
    TRUST_PROXY: optionalString,

    // Tentativas por IP, em cada rota sensível de autenticação, por janela.
    AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),

    // Requisições por IP, por janela, somando as rotas sem limite próprio.
    API_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
    API_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),

    // Endereço público do web, usado nos links dos e-mails.
    WEB_URL: optionalString.pipe(z.url().optional()),

    // Sem SMTP_URL, os e-mails só aparecem no log. Em prod ela é obrigatória.
    SMTP_URL: optionalString.pipe(z.url().optional()),
    MAIL_FROM: optionalString,

    DATABASE_URL: z.string().min(1),

    JWT_SIGN_SECRET: z.string().min(1),

    EMAIL_BINDEX_SECRET: z.string().min(1),

    CORS_ALLOWED_ORIGINS: z
      .string()
      .default("https://prod.domain")
      .transform((value) =>
        value
          .split(",")
          .map((origin) => origin.trim())
          .filter(Boolean),
      )
      .pipe(z.array(z.url()).min(1)),
  })
  .superRefine((value, context) => {
    if (value.NODE_ENV !== "prod") return;

    for (const name of ["WEB_URL", "SMTP_URL", "MAIL_FROM"] as const) {
      if (!value[name]) {
        context.addIssue({ code: "custom", path: [name], message: "Required in prod" });
      }
    }

    // Um segredo curto pode ser descoberto a partir de um único JWT, sem tocar na
    // API, e permite entrar em qualquer conta.
    for (const name of ["JWT_SIGN_SECRET", "EMAIL_BINDEX_SECRET"] as const) {
      if (value[name].length < MIN_SECRET_LENGTH) {
        const message = `Must have at least ${MIN_SECRET_LENGTH} characters in prod`;
        context.addIssue({ code: "custom", path: [name], message });
      }
    }
    if (value.JWT_SIGN_SECRET === value.EMAIL_BINDEX_SECRET) {
      const message = "Must differ from JWT_SIGN_SECRET";
      context.addIssue({ code: "custom", path: ["EMAIL_BINDEX_SECRET"], message });
    }
  })
  .transform((value) => ({
    ...value,
    WEB_URL: value.WEB_URL ?? "http://localhost:3000",
    MAIL_FROM: value.MAIL_FROM ?? "Bedrock <no-reply@localhost>",
  }));

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new InvalidEnvironmentError(z.flattenError(parsed.error).fieldErrors);
}

export const env = parsed.data;

export type Env = typeof env;
export type NodeEnv = Env["NODE_ENV"];
