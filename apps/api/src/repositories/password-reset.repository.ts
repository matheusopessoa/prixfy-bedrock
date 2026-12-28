import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../utils/prisma.js";

interface CreateResetTokenData {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
}

interface ConsumeResetTokenData {
  tokenHash: string;
  userId: string;
  password: string;
  lastPasswords: string[];
}

type ResetTokenWithUser = Prisma.PasswordResetTokenGetPayload<{ include: { user: true } }>;

export const passwordResetRepository = {
  /** Um pedido novo invalida os links anteriores do usuário. */
  async replace(data: CreateResetTokenData): Promise<void> {
    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({ where: { userId: data.userId } }),
      prisma.passwordResetToken.create({ data }),
    ]);
  },

  async existsSince(userId: string, since: Date): Promise<boolean> {
    const count = await prisma.passwordResetToken.count({
      where: { userId, createdAt: { gt: since } },
    });
    return count > 0;
  },

  findValid(tokenHash: string): Promise<ResetTokenWithUser | null> {
    return prisma.passwordResetToken.findUnique({
      where: { tokenHash, expiresAt: { gt: new Date() } },
      include: { user: true },
    });
  },

  /**
   * Gasta o token, troca a senha e encerra todas as sessões, tudo ou nada.
   * Devolve `false` se o token já foi gasto por outra requisição.
   */
  consume({ tokenHash, userId, password, lastPasswords }: ConsumeResetTokenData): Promise<boolean> {
    return prisma.$transaction(async (tx) => {
      const { count } = await tx.passwordResetToken.deleteMany({
        where: { tokenHash, expiresAt: { gt: new Date() } },
      });
      if (count === 0) return false;

      await tx.user.update({ where: { id: userId }, data: { password, lastPasswords } });
      await tx.session.deleteMany({ where: { userId } });
      return true;
    });
  },
};
