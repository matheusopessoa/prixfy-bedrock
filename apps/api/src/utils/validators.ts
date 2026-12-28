import { z } from "zod";

// Caracteres de controle quebram a linha em e-mails e logs, e o Postgres não
// aceita o NUL.
const singleLine = z.string().regex(/^\P{Cc}*$/u, "Control characters are not allowed");

const nameSchema = singleLine.trim().min(1).max(100);

// O bcrypt ignora tudo depois do 72º byte: sem o limite, senhas longas que só
// diferem no final seriam equivalentes.
const newPasswordSchema = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, "Password must be at most 72 bytes");

export const registerUserBodySchema = z.object({
  email: z.email().max(254),
  password: newPasswordSchema,
  name: nameSchema,
});

export const loginBodySchema = z.object({
  email: z.email(),
  password: z.string().min(8),
});

export const forgotPasswordBodySchema = z.object({
  email: z.email(),
});

export const resetPasswordBodySchema = z.object({
  token: z.string().min(1),
  password: newPasswordSchema,
});
