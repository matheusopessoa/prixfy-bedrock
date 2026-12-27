import { NextResponse, type NextRequest } from "next/server";

/**
 * Encaminha /api para a API, na mesma origem do web. Sem isso o cookie do
 * refresh token, SameSite=Strict, dependeria de CORS e do domínio da API.
 *
 * Fica aqui, e não nos `rewrites` do next.config, para API_URL ser lida em tempo
 * de execução: a mesma imagem Docker serve para qualquer ambiente. Em produção o
 * nginx encaminha /api antes de chegar no Next.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const apiUrl = process.env.API_URL ?? "http://localhost:3333";

  return NextResponse.rewrite(new URL(`${pathname}${search}`, apiUrl));
}

export const config = {
  matcher: "/api/:path*",
};
