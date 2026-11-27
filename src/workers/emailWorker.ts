import { Worker } from "bullmq";
import { redisConnection } from "../config/redis";
import { EMAIL_QUEUE_NAME } from "../queues/emailQueue";
import { sendEmail, type SendEmailData, type SendEmailResult } from "../jobs/sendEmail";
import { logWorkerEvents } from "./logWorkerEvents";

/**
 * O Worker é o lado CONSUMIDOR: fica escutando a fila no Redis,
 * pega jobs em espera, executa o handler e grava o resultado.
 * Rode quantos processos de worker quiser: o Redis garante que
 * cada job é entregue a um único worker por vez.
 *
 * E-mail é trabalho de I/O (espera rede), então roda direto aqui,
 * sem precisar de worker threads.
 */
export function startEmailWorker() {
  const worker = new Worker<SendEmailData, SendEmailResult>(EMAIL_QUEUE_NAME, sendEmail, {
    connection: redisConnection,
    concurrency: 3, // processa até 3 jobs em paralelo neste processo
  });

  logWorkerEvents(worker, (job) => job.data.to);

  return { close: () => worker.close() };
}
