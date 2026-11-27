import type { Queue } from "bullmq";
import { createEmailQueue } from "./emailQueue";
import { createCalcQueue } from "./calcQueue";

// Instâncias únicas das filas, usadas pela API (produtor).
// O worker não importa este arquivo: ele só precisa do nome da fila.
export const emailQueue = createEmailQueue();
export const calcQueue = createCalcQueue();

// Filas pelo nome usado na URL (/jobs/:queue)
export const queues: Record<string, Queue> = {
  email: emailQueue,
  calc: calcQueue,
};
