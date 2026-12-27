import { describe, it, expect } from "vitest";
import { app } from "../../app.js";

function login(contentType: string, payload: string) {
  return app.inject({
    method: "POST",
    url: "/api/auth/login",
    headers: { "content-type": contentType },
    payload,
  });
}

describe("error handler", () => {
  it("responde 400 quando o corpo não é um JSON válido", async () => {
    const response = await login("application/json", "{invalido");

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ message: expect.any(String) });
  });

  it("responde 415 quando o content-type não é suportado", async () => {
    const response = await login("application/xml", "<login/>");

    expect(response.statusCode).toBe(415);
  });

  it("responde 413 quando o corpo passa do limite", async () => {
    const response = await login(
      "application/json",
      JSON.stringify({ email: "a".repeat(1024 * 1024 + 1) }),
    );

    expect(response.statusCode).toBe(413);
  });
});
