import { z } from "zod";

// O bcrypt ignora tudo depois do 72º byte: sem o limite, senhas longas que só
// diferem no final seriam equivalentes.
const newPasswordSchema = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, "Password must be at most 72 bytes");

export const registerUserBodySchema = z.object({
  email: z.email(),
  password: newPasswordSchema,
  name: z.string().min(1),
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
