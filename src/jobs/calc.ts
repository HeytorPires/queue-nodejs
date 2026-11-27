import type { Job } from "bullmq";
import type { WorkerPool } from "../threads/worker-pool";
import type { CalcThreadData, CalcThreadResult } from "../threads/types";

export type CalcJobData = CalcThreadData;
export type CalcJobResult = CalcThreadResult;

/**
 * Handler do job de cálculo. Diferente do e-mail (que só espera I/O),
 * aqui o trabalho é pesado de CPU. Se rodasse direto no worker do BullMQ,
 * travaria o event loop e o worker não conseguiria nem renovar o lock do job no Redis.
 * Por isso o handler só repassa o trabalho para o WorkerPool (worker_threads).
 *
 * Recebe o pool de fora: ele é criado uma vez em src/workers/calcWorker.ts e reaproveitado.
 */
export function createCalcJob(pool: WorkerPool<CalcThreadData, CalcThreadResult>) {
  return async (job: Job<CalcJobData, CalcJobResult>): Promise<CalcJobResult> => {
    await job.log(`Enviando ${job.data.durationMs}ms de cálculo para o pool de threads`);
    const result = await pool.run({ durationMs: job.data.durationMs });
    await job.log(`Calculado na thread ${result.threadId}: ${result.iterations} iterações`);
    return result;
  };
}
