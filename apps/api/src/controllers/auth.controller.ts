import type { FastifyRequest, FastifyReply } from "fastify";
import { REFRESH_COOKIE, refreshCookieOptions } from "../config/refresh-cookie.js";
import { authService } from "../services/auth.service.js";
import { passwordResetService } from "../services/password-reset.service.js";
import { sessionService, type RefreshToken } from "../services/session.service.js";
import { UnauthorizedError } from "../utils/errors.js";
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  registerUserBodySchema,
  resetPasswordBodySchema,
} from "../utils/validators.js";

function setRefreshCookie(reply: FastifyReply, { value, expiresAt }: RefreshToken) {
  reply.setCookie(REFRESH_COOKIE, value, { ...refreshCookieOptions, expires: expiresAt });
}

export async function registerUser(request: FastifyRequest, reply: FastifyReply) {
  const data = registerUserBodySchema.parse(request.body);
  const user = await authService.register(data);
  return reply.status(201).send(user);
}

export async function loginUser(request: FastifyRequest, reply: FastifyReply) {
  const data = loginBodySchema.parse(request.body);
  const { refreshToken, ...body } = await authService.login(data, request.server);
  if (refreshToken) setRefreshCookie(reply, refreshToken);
  return reply.status(200).send(body);
}

export async function refreshSession(request: FastifyRequest, reply: FastifyReply) {
  const token = request.cookies[REFRESH_COOKIE];
  if (!token) {
    throw new UnauthorizedError();
  }

  const { refreshToken, ...body } = await authService.refresh(token, request.server);
  if (refreshToken) setRefreshCookie(reply, refreshToken);
  return reply.status(200).send(body);
}

export async function logoutUser(request: FastifyRequest, reply: FastifyReply) {
  const token = request.cookies[REFRESH_COOKIE];
  if (token) {
    await sessionService.revoke(token);
  }

  reply.clearCookie(REFRESH_COOKIE, refreshCookieOptions);
  return reply.status(204).send();
}

export async function getCurrentUser(request: FastifyRequest, reply: FastifyReply) {
  const user = await authService.getUser(request.user.sub);
  return reply.status(200).send(user);
}

export async function forgotPassword(request: FastifyRequest, reply: FastifyReply) {
  const { email } = forgotPasswordBodySchema.parse(request.body);

  // Sem await: esperar o envio tornaria a resposta mais lenta só para e-mails
  // cadastrados, revelando quais existem.
  passwordResetService.request(email).catch((error: unknown) => {
    request.log.error(error, "Falha ao enviar o e-mail de redefinição de senha");
  });

  return reply.status(202).send();
}

export async function resetPassword(request: FastifyRequest, reply: FastifyReply) {
  const data = resetPasswordBodySchema.parse(request.body);
  await passwordResetService.reset(data);
  return reply.status(204).send();
}
