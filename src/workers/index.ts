import { startCalcWorker } from "./calcWorker";
import { startEmailWorker } from "./emailWorker";

// Processo consumidor: sobe os workers de todas as filas.
const workers = [startEmailWorker(), startCalcWorker()];

/**
 * Graceful shutdown: ao receber Ctrl+C, para de pegar jobs novos
 * e espera os que estão em andamento terminarem.
 */
async function shutdown(signal: string) {
  console.log(`\n${signal} recebido, encerrando workers...`);
  await Promise.all(workers.map((worker) => worker.close()));
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
