"use client";

import { Field, Form } from "@/components/form";
import { useAuth, useRedirectWhen } from "@/lib/auth";

export function LoginForm() {
  const { login } = useAuth();
  useRedirectWhen("authenticated", "/");

  return (
    <Form
      submitLabel="Entrar"
      onSubmit={({ email, password }) => login({ email, password })}
      errorMessages={{ 400: "E-mail ou senha incorretos.", 401: "E-mail ou senha incorretos." }}
    >
      <Field label="E-mail" name="email" type="email" autoComplete="email" />
      <Field label="Senha" name="password" type="password" autoComplete="current-password" />
    </Form>
  );
}
