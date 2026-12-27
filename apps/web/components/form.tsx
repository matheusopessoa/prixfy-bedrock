"use client";

import { useId, type ComponentProps, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useForm } from "@/lib/use-form";

export function Field({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  const id = useId();

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        required
        aria-describedby={hint && `${id}-hint`}
        className="h-12 rounded-lg border border-line bg-transparent px-4 text-base outline-none transition-colors focus-visible:border-foreground focus-visible:ring-1 focus-visible:ring-foreground"
        {...props}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

export function NewPasswordField({ label }: { label: string }) {
  return (
    <Field
      label={label}
      name="password"
      type="password"
      autoComplete="new-password"
      minLength={8}
      maxLength={72}
      hint="Use pelo menos 8 caracteres."
    />
  );
}

export function Button(props: ComponentProps<"button">) {
  return (
    <button
      className="h-12 cursor-pointer rounded-lg bg-foreground px-5 text-base font-medium text-background transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-default disabled:opacity-50"
      {...props}
    />
  );
}

interface FormProps {
  onSubmit: Parameters<typeof useForm>[0];
  errorMessages?: Record<number, string>;
  submitLabel: string;
  children: ReactNode;
}

export function Form({ onSubmit, errorMessages, submitLabel, children }: FormProps) {
  const form = useForm(onSubmit, errorMessages);
  const { status } = useAuth();

  return (
    // `method="post"` evita que um envio antes de o JavaScript carregar coloque
    // a senha na URL.
    <form method="post" onSubmit={form.onSubmit} className="flex flex-col gap-5">
      {children}
      {form.error && (
        <p role="alert" className="border-l-2 border-foreground pl-3 text-sm">
          {form.error}
        </p>
      )}
      <Button type="submit" disabled={form.pending || status === "loading"}>
        {submitLabel}
      </Button>
    </form>
  );
}
