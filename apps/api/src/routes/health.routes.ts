import type { FastifyInstance } from "fastify";
import { noRateLimit } from "../config/rate-limit.js";
import { checkHealth } from "../controllers/health.controller.js";

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", noRateLimit, checkHealth);
}