"use client";

import { useState, type SubmitEvent } from "react";
import { ApiError } from "./api";

const DEFAULT_MESSAGES: Record<number, string> = {
  400: "Confira os dados e tente de novo.",
  429: "Muitas tentativas. Aguarde um minuto e tente de novo.",
};

/**
 * Envio de formulário com estado de carregamento e mensagem de erro. `messages`
 * traduz o status da resposta para o contexto da tela.
 */
export function useForm(
  submit: (data: Record<string, string>) => Promise<void>,
  messages: Record<number, string> = {},
) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;

    setPending(true);
    setError(null);
    try {
      await submit(data);
    } catch (cause) {
      const status = cause instanceof ApiError ? cause.status : 0;
      setError(
        messages[status] ??
          DEFAULT_MESSAGES[status] ??
          "Não foi possível concluir agora. Tente de novo em instantes.",
      );
    } finally {
      setPending(false);
    }
  }

  return { pending, error, onSubmit };
}
