"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/form";
import type { User } from "@/lib/api";
import { useAuth, useRedirectWhen } from "@/lib/auth";

export default function Home() {
  const { status, logout, authFetch } = useAuth();
  const [profile, setProfile] = useState<User | null>(null);
  const [failed, setFailed] = useState(false);
  useRedirectWhen("anonymous", "/login");

  useEffect(() => {
    if (status !== "authenticated") return;
    authFetch<User>("/auth/me")
      .then(setProfile)
      .catch(() => setFailed(true));
  }, [status, authFetch]);

  if (failed && status === "authenticated") {
    return <p role="alert" className="m-auto">Não foi possível carregar seus dados. Recarregue a página.</p>;
  }

  if (status !== "authenticated" || !profile) {
    return <p role="status" className="m-auto text-muted">Carregando…</p>;
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-16">
      <h1 className="text-3xl font-medium tracking-tight">Olá, {profile.name}</h1>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 border-y border-line py-5">
        <dt className="text-muted">E-mail</dt>
        <dd className="break-all">{profile.email}</dd>
        <dt className="text-muted">Conta criada em</dt>
        <dd>{new Date(profile.createdAt).toLocaleDateString("pt-BR")}</dd>
      </dl>
      <Button onClick={() => logout()}>Sair</Button>
    </main>
  );
}
