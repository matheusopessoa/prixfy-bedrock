export interface User {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
}

export class ApiError extends Error {
  constructor(public readonly status: number) {
    super(`A API respondeu ${status}`);
    this.name = "ApiError";
  }
}

export interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  accessToken?: string;
}

/** Chamada à API. Lança `ApiError` para qualquer resposta fora de 2xx. */
export async function api<T = void>(path: string, options: ApiOptions = {}): Promise<T> {
  const { method = "GET", body, accessToken } = options;
  const headers = new Headers();
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    throw new ApiError(response.status);
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
