import type { Metadata } from "next";
import { AuthScreen, TextLink } from "@/components/auth-screen";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <AuthScreen
      title="Entrar"
      footer={
        <div className="flex flex-col gap-3">
          <TextLink href="/forgot-password">Esqueci minha senha</TextLink>
          <p>
            Ainda não tem conta? <TextLink href="/register">Criar conta</TextLink>
          </p>
        </div>
      }
    >
      <LoginForm />
    </AuthScreen>
  );
}
