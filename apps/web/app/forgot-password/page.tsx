import type { Metadata } from "next";
import { AuthScreen, TextLink } from "@/components/auth-screen";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function ForgotPasswordPage() {
  return (
    <AuthScreen
      title="Recuperar senha"
      description="Enviaremos um link para você criar uma nova senha."
      footer={<TextLink href="/login">Voltar para o login</TextLink>}
    >
      <ForgotPasswordForm />
    </AuthScreen>
  );
}
