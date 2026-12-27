import type { Metadata } from "next";
import { AuthScreen, TextLink } from "@/components/auth-screen";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = {
  title: "Nova senha",
  // O token está na URL: não pode vazar no cabeçalho Referer.
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const { token } = await searchParams;

  return (
    <AuthScreen
      title="Nova senha"
      footer={<TextLink href="/forgot-password">Pedir outro link</TextLink>}
    >
      {typeof token === "string" && token ? (
        <ResetPasswordForm token={token} />
      ) : (
        <p role="alert">Este link está incompleto. Abra o link do e-mail ou peça um novo.</p>
      )}
    </AuthScreen>
  );
}
