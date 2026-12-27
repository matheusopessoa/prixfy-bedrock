"use client";

import { Field, Form, NewPasswordField } from "@/components/form";
import { api } from "@/lib/api";
import { useAuth, useRedirectWhen } from "@/lib/auth";

export function RegisterForm() {
  const { login } = useAuth();
  useRedirectWhen("authenticated", "/");

  return (
    <Form
      submitLabel="Criar conta"
      onSubmit={async ({ name, email, password }) => {
        await api("/auth/register", { method: "POST", body: { name, email, password } });
        await login({ email, password });
      }}
      errorMessages={{ 409: "Já existe uma conta com esse e-mail." }}
    >
      <Field label="Nome" name="name" autoComplete="name" />
      <Field label="E-mail" name="email" type="email" autoComplete="email" />
      <NewPasswordField label="Senha" />
    </Form>
  );
}
