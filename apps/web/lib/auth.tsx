"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api, ApiError, type ApiOptions, type AuthResponse, type User } from "./api";

type Status = "loading" | "authenticated" | "anonymous";

interface Credentials {
  email: string;
  password: string;
}

interface AuthContextValue {
  status: Status;
  user: User | null;
  login(credentials: Credentials): Promise<void>;
  logout(): Promise<void>;
  /** Como `api`, com o access token. Se ele expirou, renova e tenta de novo. */
  authFetch<T>(path: string, options?: Omit<ApiOptions, "accessToken">): Promise<T>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<User | null>(null);
  // Só em memória, nunca em localStorage, que qualquer script da página lê. Ao
  // recarregar, o cookie httpOnly do refresh token recupera a sessão.
  const accessToken = useRef<string | null>(null);
  const pendingRefresh = useRef<Promise<string> | null>(null);

  const startSession = useCallback((response: AuthResponse) => {
    accessToken.current = response.accessToken;
    setUser(response.user);
    setStatus("authenticated");
  }, []);

  const endSession = useCallback(() => {
    accessToken.current = null;
    setUser(null);
    setStatus("anonymous");
  }, []);

  // Chamadas simultâneas compartilham uma única renovação.
  const refresh = useCallback(() => {
    pendingRefresh.current ??= api<AuthResponse>("/auth/refresh", { method: "POST" })
      .then((response) => {
        startSession(response);
        return response.accessToken;
      })
      .finally(() => {
        pendingRefresh.current = null;
      });
    return pendingRefresh.current;
  }, [startSession]);

  useEffect(() => {
    refresh().catch(endSession);
  }, [refresh, endSession]);

  const login = useCallback(
    async (credentials: Credentials) => {
      startSession(await api<AuthResponse>("/auth/login", { method: "POST", body: credentials }));
    },
    [startSession],
  );

  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    endSession();
  }, [endSession]);

  const authFetch = useCallback(
    async <T,>(path: string, options: Omit<ApiOptions, "accessToken"> = {}): Promise<T> => {
      const isUnauthorized = (error: unknown) => error instanceof ApiError && error.status === 401;

      if (accessToken.current) {
        try {
          return await api<T>(path, { ...options, accessToken: accessToken.current });
        } catch (error) {
          if (!isUnauthorized(error)) throw error;
        }
      }

      try {
        const renewed = await refresh();
        return await api<T>(path, { ...options, accessToken: renewed });
      } catch (error) {
        if (isUnauthorized(error)) endSession();
        throw error;
      }
    },
    [refresh, endSession],
  );

  const value = useMemo(
    () => ({ status, user, login, logout, authFetch }),
    [status, user, login, logout, authFetch],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth precisa estar dentro de <AuthProvider>");
  }
  return context;
}

/** Leva para `path` assim que a sessão estiver no estado `when`. */
export function useRedirectWhen(when: Exclude<Status, "loading">, path: string) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === when) router.replace(path);
  }, [status, when, path, router]);
}
