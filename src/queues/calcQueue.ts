import { Queue } from "bullmq";
import { redisConnection } from "../config/redis";
import type { CalcJobData, CalcJobResult } from "../jobs/calc";

export const CALC_QUEUE_NAME = "calc";

export type CalcQueue = Queue<CalcJobData, CalcJobResult>;

/**
 * Fila de cálculos pesados. Processada por src/workers/calcWorker.ts.
 * A instância é criada uma vez em src/queues/index.ts.
 */
export const createCalcQueue = (): CalcQueue =>
  new Queue(CALC_QUEUE_NAME, {
    connection: redisConnection,
    defaultJobOptions: {
      attempts: 2,
      backoff: { type: "fixed", delay: 1000 },
      removeOnComplete: { count: 100 },
      removeOnFail: { count: 500 },
    },
  });
