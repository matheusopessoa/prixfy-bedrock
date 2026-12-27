import type { CookieSerializeOptions } from "@fastify/cookie";
import { env } from "./env.js";

export const REFRESH_COOKIE = "refresh_token";

// httpOnly deixa o token fora do alcance de JavaScript (XSS), e SameSite=Strict
// impede que outro site dispare refresh ou logout pelo usuário (CSRF).
export const refreshCookieOptions: CookieSerializeOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: env.NODE_ENV === "prod",
  path: "/api/auth",
};
