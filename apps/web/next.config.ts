import path from "node:path";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// 'unsafe-inline' é o que o Next exige sem nonce, e nonce impediria páginas
// estáticas. O resto ainda limita um XSS: nada carrega de fora nem envia dados
// para outro domínio. O React em dev usa eval.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  // Nenhum site pode embutir as telas para induzir cliques.
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=()" },
];

// O endereço desta página dá acesso a quem o tiver.
const secretUrlHeaders = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Cache-Control", value: "no-store" },
];

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  headers: async () => [
    { source: "/:path*", headers: securityHeaders },
    // Quando duas regras definem o mesmo cabeçalho, vale a última.
    { source: "/reset-password", headers: secretUrlHeaders },
  ],
  // Num workspace pnpm as dependências reais vivem em <raiz>/node_modules/.pnpm
  // e apps/web/node_modules é só uma árvore de symlinks. Sem ampliar o tracing
  // para a raiz, o standalone sai sem elas.
  outputFileTracingRoot: path.join(__dirname, "../../"),
};

export default nextConfig;
