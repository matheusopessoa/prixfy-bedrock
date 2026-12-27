import type { FastifyRequest } from "fastify";
import { UnauthorizedError } from "./errors.js";

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string };
    user: { sub: string };
  }
}

/** `onRequest` das rotas que exigem login. Preenche `request.user`. */
export async function authenticate(request: FastifyRequest): Promise<void> {
  try {
    await request.jwtVerify();
  } catch {
    throw new UnauthorizedError();
  }
}
