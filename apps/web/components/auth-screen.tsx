import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

interface AuthScreenProps {
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
}

export function AuthScreen({ title, description, children, footer }: AuthScreenProps) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-8 px-6 py-16">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
        {description && <p className="text-muted">{description}</p>}
      </header>
      {children}
      {footer && <footer className="text-sm text-muted">{footer}</footer>}
    </main>
  );
}

export function TextLink(props: ComponentProps<typeof Link>) {
  return <Link className="font-medium text-foreground underline underline-offset-4" {...props} />;
}
