import fastify from "fastify";
import { healthRoutes } from "./routes/health.routes.js";
import { authRoutes } from "./routes/auth.routes.js";
import { errorHandler } from "./utils/error-handler.js";
import fastifyJwt from "@fastify/jwt";
import cors from "@fastify/cors";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { env } from "./config/env.js";
import { corsOptions } from "./config/cors.js";
import { rateLimitOptions } from "./config/rate-limit.js";

export const app = fastify({
  logger: env.NODE_ENV !== "test",
  trustProxy: env.TRUST_PROXY ?? false,
});

// Toda resposta é dado de alguém ou muda a cada instante: nada fica em cache.
app.addHook("onRequest", async (_request, reply) => {
  reply.headers({ "cache-control": "no-store", "x-content-type-options": "nosniff" });
});

app.register(cors, corsOptions);
app.register(cookie);
app.register(rateLimit, rateLimitOptions);

app.register(fastifyJwt, {
  secret: env.JWT_SIGN_SECRET,
});

app.setErrorHandler(errorHandler);
app.register(healthRoutes, { prefix: "/api" }); // HEALTH
app.register(authRoutes, { prefix: "/api/auth" }); // AUTH
