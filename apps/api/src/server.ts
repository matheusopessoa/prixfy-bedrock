import { app } from "./app.js";
import { env } from "./config/env.js";

const start = async () => {
  try {
    // O host '0.0.0.0' é necessário para expor a porta corretamente no Docker
    await app.listen({ port: env.PORT, host: "0.0.0.0" });
    console.log(`🚀 Servidor HTTP rodando na porta ${env.PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
