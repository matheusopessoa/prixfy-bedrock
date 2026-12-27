import type { FastifyInstance } from "fastify";
import type { User } from "../generated/prisma/client.js";
import { userRepository } from "../repositories/user.repository.js";
import { emailBindex } from "../utils/bindex.js";
import { UserAlreadyExistsError, UnauthorizedError } from "../utils/errors.js";
import { hash, compare } from "../utils/hash.js";
import { sessionService, type RefreshToken } from "./session.service.js";

const ACCESS_TOKEN_TTL = "15m";

interface RegisterUserInput {
  email: string;
  password: string;
  name: string;
}

interface LoginUserInput {
  email: string;
  password: string;
}

interface PublicUser {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken?: RefreshToken;
}

function toPublicUser({ id, email, name, createdAt }: User): PublicUser {
  return { id, email, name, createdAt };
}

function signAccessToken(userId: string, app: FastifyInstance): string {
  return app.jwt.sign({ sub: userId }, { expiresIn: ACCESS_TOKEN_TTL });
}

// Comparar contra um hash qualquer quando o e-mail não existe iguala o tempo de
// resposta, que de outra forma revelaria quais e-mails têm conta.
const dummyHash = hash("no-such-user");

export const authService = {
  async register({ email, password, name }: RegisterUserInput): Promise<PublicUser> {
    const bindex = emailBindex(email);

    const existingUser = await userRepository.findByEmailBindex(bindex);
    if (existingUser) {
      throw new UserAlreadyExistsError(email);
    }

    const hashedPassword = await hash(password);

    const user = await userRepository.create({
      email,
      emailBindex: bindex,
      password: hashedPassword,
      name,
      lastPasswords: [hashedPassword],
    });
    if (!user) {
      throw new UserAlreadyExistsError(email);
    }

    return toPublicUser(user);
  },

  async login({ email, password }: LoginUserInput, app: FastifyInstance): Promise<AuthResult> {
    const user = await userRepository.findByEmailBindex(emailBindex(email));

    const passwordMatches = await compare(password, user?.password ?? (await dummyHash));
    if (!user || !passwordMatches) {
      throw new UnauthorizedError();
    }

    return {
      user: toPublicUser(user),
      accessToken: signAccessToken(user.id, app),
      refreshToken: await sessionService.create(user.id),
    };
  },

  async refresh(token: string, app: FastifyInstance): Promise<AuthResult> {
    const { userId, refreshToken } = await sessionService.refresh(token);

    return {
      user: await authService.getUser(userId),
      accessToken: signAccessToken(userId, app),
      ...(refreshToken && { refreshToken }),
    };
  },

  async getUser(id: string): Promise<PublicUser> {
    const user = await userRepository.findById(id);
    if (!user) {
      throw new UnauthorizedError();
    }
    return toPublicUser(user);
  },
};
