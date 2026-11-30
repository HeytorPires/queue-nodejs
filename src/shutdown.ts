import type { Server } from "node:http";

/**
 * Graceful shutdown: ao receber Ctrl+C (SIGINT) ou SIGTERM (PM2/Docker),
 * para de aceitar requests, roda o `cleanup` (ex.: esperar os jobs em
 * andamento terminarem) e só então sai.
 */
export function handleShutdown(server: Server, cleanup: () => Promise<void>) {
  async function shutdown(signal: string) {
    console.log(`\n${signal} recebido, encerrando...`);
    server.close(); // para de aceitar conexões novas
    await cleanup();
    process.exit(0);
  }

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}
