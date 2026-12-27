import type { FastifyInstance } from "fastify";
import { authRateLimit } from "../config/rate-limit.js";
import {
  forgotPassword,
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshSession,
  registerUser,
  resetPassword,
} from "../controllers/auth.controller.js";
import { authenticate } from "../utils/authenticate.js";

export async function authRoutes(app: FastifyInstance) {
  app.post("/register", authRateLimit, registerUser);
  app.post("/login", authRateLimit, loginUser);
  app.post("/refresh", refreshSession);
  app.post("/logout", logoutUser);
  app.get("/me", { onRequest: authenticate }, getCurrentUser);
  app.post("/forgot-password", authRateLimit, forgotPassword);
  app.post("/reset-password", authRateLimit, resetPassword);
}
