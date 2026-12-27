import { Prisma, type User } from "../generated/prisma/client.js";
import { prisma } from "../utils/prisma.js";

export interface CreateUserData {
  email: string;
  emailBindex: string;
  password: string;
  name: string;
  lastPasswords: string[];
}

export const userRepository = {
  findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } });
  },

  findByEmailBindex(emailBindex: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { emailBindex } });
  },

  /** Devolve `null` se o e-mail já existe, inclusive em cadastros simultâneos. */
  async create(data: CreateUserData): Promise<User | null> {
    try {
      return await prisma.user.create({ data });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return null;
      }
      throw error;
    }
  },
};
