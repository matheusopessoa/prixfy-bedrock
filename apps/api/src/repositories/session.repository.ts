import type { Session } from "../generated/prisma/client.js";
import { prisma } from "../utils/prisma.js";

interface CreateSessionData {
  userId: string;
  refreshTokenHash: string;
  expiresAt: Date;
}

interface RotateSessionData {
  id: string;
  currentHash: string;
  newHash: string;
  expiresAt: Date;
}

export const sessionRepository = {
  create(data: CreateSessionData): Promise<Session> {
    return prisma.session.create({ data });
  },

  findById(id: string): Promise<Session | null> {
    return prisma.session.findUnique({ where: { id } });
  },

  /**
   * Troca o token só se `currentHash` ainda for o atual. Devolve `false` quando
   * outra requisição trocou antes.
   */
  async rotate({ id, currentHash, newHash, expiresAt }: RotateSessionData): Promise<boolean> {
    const { count } = await prisma.session.updateMany({
      where: { id, refreshTokenHash: currentHash },
      data: {
        refreshTokenHash: newHash,
        previousTokenHash: currentHash,
        rotatedAt: new Date(),
        expiresAt,
      },
    });
    return count === 1;
  },

  async delete(id: string): Promise<void> {
    await prisma.session.deleteMany({ where: { id } });
  },

  async deleteExpired(userId: string): Promise<void> {
    await prisma.session.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } });
  },
};
