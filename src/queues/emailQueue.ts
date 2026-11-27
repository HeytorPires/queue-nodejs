import { Queue } from "bullmq";
import { redisConnection } from "../config/redis";
import type { SendEmailData, SendEmailResult } from "../jobs/sendEmail";

export const EMAIL_QUEUE_NAME = "email";

export type EmailQueue = Queue<SendEmailData, SendEmailResult>;

/**
 * A Queue é o lado PRODUTOR: só adiciona e consulta jobs.
 * Quem processa é o Worker (src/workers/emailWorker.ts), em outro processo.
 * É uma função (e não uma instância exportada) para quem importa só o nome
 * da fila, como o worker, não abrir uma conexão com o Redis à toa.
 * A instância é criada uma vez em src/queues/index.ts.
 */
export const createEmailQueue = (): EmailQueue =>
  new Queue(EMAIL_QUEUE_NAME, {
    connection: redisConnection,
    // Opções aplicadas a todo job adicionado, a menos que sobrescritas no `add`.
    defaultJobOptions: {
      attempts: 3, // até 3 tentativas no total
      backoff: { type: "exponential", delay: 1000 }, // espera 1s, 2s, 4s... entre tentativas
      removeOnComplete: { count: 100 }, // mantém só os 100 últimos concluídos no Redis
      removeOnFail: { count: 500 }, // mantém os 500 últimos falhos (para inspeção)
    },
  });
