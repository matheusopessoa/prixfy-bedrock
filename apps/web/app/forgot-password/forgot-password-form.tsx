"use client";

import { useState } from "react";
import { Field, Form } from "@/components/form";
import { api } from "@/lib/api";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo) {
    return (
      <p role="status">
        Se houver uma conta com <strong>{sentTo}</strong>, o link chega em instantes. Ele vale por 30
        minutos.
      </p>
    );
  }

  return (
    <Form
      submitLabel="Enviar link"
      onSubmit={async ({ email }) => {
        await api("/auth/forgot-password", { method: "POST", body: { email } });
        setSentTo(email);
      }}
    >
      <Field label="E-mail" name="email" type="email" autoComplete="email" />
    </Form>
  );
}
