import type { Session } from "../generated/prisma/client.js";
import { sessionRepository } from "../repositories/session.repository.js";
import { UnauthorizedError } from "../utils/errors.js";
import { generateToken, hashesMatch, hashToken } from "../utils/token.js";

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Duas abas podem renovar ao mesmo tempo com o mesmo cookie. A que chega depois
// apresenta um token recém-trocado, o que não é sinal de roubo.
const ROTATION_GRACE_MS = 10_000;

export interface RefreshToken {
  value: string;
  expiresAt: Date;
}

interface RefreshResult {
  userId: string;
  /** Ausente na janela de tolerância: o navegador já recebeu o token novo. */
  refreshToken?: RefreshToken;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// O token leva o id da sessão junto do segredo. Assim qualquer token antigo,
// e não só o último, é reconhecido como reutilizado.
function parse(token: string): { id: string; secretHash: string } | null {
  const [id, secret, ...rest] = token.split(".");
  if (!id || !UUID.test(id) || !secret || rest.length > 0) return null;
  return { id, secretHash: hashToken(secret) };
}

function isWithinGrace(session: Session, secretHash: string): boolean {
  return (
    hashesMatch(secretHash, session.previousTokenHash) &&
    session.rotatedAt !== null &&
    Date.now() - session.rotatedAt.getTime() < ROTATION_GRACE_MS
  );
}

export const sessionService = {
  async create(userId: string): Promise<RefreshToken> {
    await sessionRepository.deleteExpired(userId);

    const secret = generateToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    const session = await sessionRepository.create({
      userId,
      refreshTokenHash: hashToken(secret),
      expiresAt,
    });

    return { value: `${session.id}.${secret}`, expiresAt };
  },

  async refresh(token: string): Promise<RefreshResult> {
    const parsed = parse(token);
    const session = parsed && (await sessionRepository.findById(parsed.id));
    if (!session || session.expiresAt <= new Date()) {
      throw new UnauthorizedError();
    }

    if (hashesMatch(parsed.secretHash, session.refreshTokenHash)) {
      const secret = generateToken();
      const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
      const rotated = await sessionRepository.rotate({
        id: session.id,
        currentHash: session.refreshTokenHash,
        newHash: hashToken(secret),
        expiresAt,
      });

      if (rotated) {
        return {
          userId: session.userId,
          refreshToken: { value: `${session.id}.${secret}`, expiresAt },
        };
      }

      // Outra requisição trocou o token, ou encerrou a sessão, nesse intervalo.
      const current = await sessionRepository.findById(session.id);
      if (current && isWithinGrace(current, parsed.secretHash)) {
        return { userId: current.userId };
      }
      throw new UnauthorizedError();
    }

    if (isWithinGrace(session, parsed.secretHash)) {
      return { userId: session.userId };
    }

    // Um token já trocado voltou: alguém tem uma cópia. Como não dá para saber
    // quem é o dono legítimo, a sessão é encerrada para os dois.
    await sessionRepository.delete(session.id);
    throw new UnauthorizedError();
  },

  async revoke(token: string): Promise<void> {
    const parsed = parse(token);
    const session = parsed && (await sessionRepository.findById(parsed.id));
    if (!session) return;

    if (
      hashesMatch(parsed.secretHash, session.refreshTokenHash) ||
      isWithinGrace(session, parsed.secretHash)
    ) {
      await sessionRepository.delete(session.id);
    }
  },
};
