import type { Metadata } from "next";
import { AuthScreen, TextLink } from "@/components/auth-screen";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function RegisterPage() {
  return (
    <AuthScreen
      title="Criar conta"
      footer={
        <p>
          Já tem conta? <TextLink href="/login">Entrar</TextLink>
        </p>
      }
    >
      <RegisterForm />
    </AuthScreen>
  );
}
