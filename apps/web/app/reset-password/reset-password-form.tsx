"use client";

import { useState } from "react";
import { TextLink } from "@/components/auth-screen";
import { Form, NewPasswordField } from "@/components/form";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export function ResetPasswordForm({ token }: { token: string }) {
  const { logout } = useAuth();
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <p role="status">
        Senha alterada. <TextLink href="/login">Entrar com a nova senha</TextLink>
      </p>
    );
  }

  return (
    <Form
      submitLabel="Salvar nova senha"
      onSubmit={async ({ password }) => {
        await api("/auth/reset-password", { method: "POST", body: { token, password } });
        setDone(true);
        // A API encerrou todas as sessões; isto só limpa a deste navegador.
        await logout().catch(() => {});
      }}
      errorMessages={{
        400: "Este link expirou ou já foi usado. Peça um novo.",
        422: "Você já usou essa senha há pouco tempo. Escolha outra.",
      }}
    >
      <NewPasswordField label="Nova senha" />
    </Form>
  );
}
