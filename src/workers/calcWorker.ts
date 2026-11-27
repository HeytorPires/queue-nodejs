import path from "node:path";
import { Worker } from "bullmq";
import { redisConnection } from "../config/redis";
import { CALC_QUEUE_NAME } from "../queues/calcQueue";
import { createCalcJob, type CalcJobData, type CalcJobResult } from "../jobs/calc";
import { WorkerPool } from "../threads/worker-pool";
import type { CalcThreadData, CalcThreadResult } from "../threads/types";
import { logWorkerEvents } from "./logWorkerEvents";

const POOL_SIZE = 2;

/**
 * Duas camadas de fila:
 * 1. BullMQ (Redis): guarda o job, faz retry, delay, prioridade, sobrevive a restart.
 * 2. WorkerPool (memória): distribui o cálculo entre threads, sem travar o event loop.
 *
 * A concorrência do BullMQ (4) é maior que o pool (2) de propósito:
 * 4 jobs ficam "active", 2 rodam nas threads e 2 esperam na fila interna do pool.
 */
export function startCalcWorker() {
  // Rodando com tsx o arquivo é .ts; depois do build (dist/) é .js
  const threadFile = path.resolve(
    __dirname,
    `../threads/calc.thread${path.extname(__filename)}`,
  );
  const pool = new WorkerPool<CalcThreadData, CalcThreadResult>(threadFile, POOL_SIZE);

  const worker = new Worker<CalcJobData, CalcJobResult>(CALC_QUEUE_NAME, createCalcJob(pool), {
    connection: redisConnection,
    concurrency: 4,
  });

  logWorkerEvents(worker, (job) => `${job.data.durationMs}ms`);

  return {
    close: async () => {
      await worker.close(); // espera os jobs ativos terminarem
      await pool.close(); // depois encerra as threads
    },
  };
}
