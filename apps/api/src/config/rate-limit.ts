import type { RateLimitPluginOptions } from "@fastify/rate-limit";
import type { RouteShorthandOptions } from "fastify";
import { TooManyRequestsError } from "../utils/errors.js";
import { env } from "./env.js";

// `global: false`: só as rotas que pedem têm limite. A contagem fica na memória
// do processo; com mais de uma instância da API, configure a opção `redis`.
export const rateLimitOptions: RateLimitPluginOptions = {
  global: false,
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
