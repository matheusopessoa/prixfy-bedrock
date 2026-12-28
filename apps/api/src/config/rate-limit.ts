import type { RateLimitPluginOptions } from "@fastify/rate-limit";
import type { RouteShorthandOptions } from "fastify";
import { TooManyRequestsError } from "../utils/errors.js";
import { env } from "./env.js";

// O limite geral, por IP, vale para toda rota sem um próprio. A contagem fica na
// memória do processo; com mais de uma instância da API, configure a opção `redis`.
export const rateLimitOptions: RateLimitPluginOptions = {
  max: env.API_RATE_LIMIT_MAX,
  timeWindow: env.API_RATE_LIMIT_WINDOW_MS,
  errorResponseBuilder: () => new TooManyRequestsError(),
};

export const authRateLimit: RouteShorthandOptions = {
  config: {
    rateLimit: {
      max: env.AUTH_RATE_LIMIT_MAX,
      timeWindow: env.AUTH_RATE_LIMIT_WINDOW_MS,
    },
  },
};

/** O healthcheck do deploy não pode falhar por excesso de requisições. */
export const noRateLimit: RouteShorthandOptions = { config: { rateLimit: false } };
