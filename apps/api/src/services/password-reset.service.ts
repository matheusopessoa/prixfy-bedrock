import { env } from "../config/env.js";
import { passwordResetRepository } from "../repositories/password-reset.repository.js";
import { userRepository } from "../repositories/user.repository.js";
import { emailBindex } from "../utils/bindex.js";
import { InvalidResetTokenError, PasswordRecentlyUsedError } from "../utils/errors.js";
import { compare, hash } from "../utils/hash.js";
import { mailer } from "../utils/mailer.js";
import { generateToken, hashToken } from "../utils/token.js";

const RESET_TOKEN_TTL_MINUTES = 30;
// Impede encher a caixa de alguém e invalidar sem parar o link que a pessoa pediu.
const RESEND_COOLDOWN_MINUTES = 2;
const PASSWORD_HISTORY_SIZE = 5;

interface ResetPasswordInput {
  token: string;
  password: string;
}

export const passwordResetService = {
  async request(email: string): Promise<void> {
    const user = await userRepository.findByEmailBindex(emailBindex(email));
    if (!user) return;

    // Vale por conta, não por IP. O link anterior continua funcionando.
    const cooldownStart = new Date(Date.now() - RESEND_COOLDOWN_MINUTES * 60_000);
    if (await passwordResetRepository.existsSince(user.id, cooldownStart)) return;

    const token = generateToken();
    await passwordResetRepository.replace({
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60_000),
    });

    const link = new URL("/reset-password", env.WEB_URL);
    link.searchParams.set("token", token);

    await mailer.send({
      to: user.email,
      subject: "Redefinição de senha",
      text: [
        // Sem o nome: o cadastro não confirma o e-mail, então quem recebe pode não ser
        // quem o escolheu.
        "Olá.",
        `Para criar uma nova senha, acesse o link abaixo em até ${RESET_TOKEN_TTL_MINUTES} minutos:`,
        link.href,
        "Se você não pediu a redefinição, ignore este e-mail. Sua senha continua a mesma.",
      ].join("\n\n"),
    });
  },

  async reset({ token, password }: ResetPasswordInput): Promise<void> {
    const tokenHash = hashToken(token);
    const resetToken = await passwordResetRepository.findValid(tokenHash);
    if (!resetToken) {
      throw new InvalidResetTokenError();
    }

    const { user } = resetToken;
    const lastPasswords = user.lastPasswords as string[];
    const matches = await Promise.all(lastPasswords.map((old) => compare(password, old)));
    if (matches.includes(true)) {
      throw new PasswordRecentlyUsedError();
    }

    const hashedPassword = await hash(password);
    const consumed = await passwordResetRepository.consume({
      tokenHash,
      userId: user.id,
      password: hashedPassword,
      lastPasswords: [hashedPassword, ...lastPasswords].slice(0, PASSWORD_HISTORY_SIZE),
    });
    if (!consumed) {
      throw new InvalidResetTokenError();
    }
  },
};
