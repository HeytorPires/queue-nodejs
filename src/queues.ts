import { Queue, type ConnectionOptions } from "bullmq";
import type { CalcThreadData, CalcThreadResult } from "./threads/types";

// Conexão com o Redis, compartilhada pela API (produtor) e pelo worker (consumidor).
// O Redis é o "meio de campo": a API grava jobs nele e o worker lê de lá.
export const connection: ConnectionOptions = {
  host: "localhost",
  port: 6379,
  // Obrigatório para Workers no BullMQ: comandos bloqueantes não podem dar timeout por retry.
  maxRetriesPerRequest: null,
};

// Dados de cada tipo de job (precisam ser serializáveis em JSON)
export type EmailData = { to: string; subject: string };
export type EmailResult = { messageId: string; sentAt: string };
export type CalcData = CalcThreadData;
export type CalcResult = CalcThreadResult;

// Fila de e-mails: trabalho de I/O, instável (falha às vezes).
export const emailQueue = new Queue<EmailData, EmailResult>("email", {
  connection,
  // Opções aplicadas a todo job adicionado, a menos que sobrescritas no `add`.
  defaultJobOptions: {
    attempts: 3, // até 3 tentativas no total
    backoff: { type: "exponential", delay: 1000 }, // espera 1s, 2s, 4s... entre tentativas, funciona de forma exponencial
    removeOnComplete: { count: 100 }, // mantém só os 100 últimos concluídos no Redis
    removeOnFail: { count: 500 }, // mantém os 500 últimos falhos (para inspeção)
  },
});

// Fila de cálculos: trabalho pesado de CPU, processado em worker threads.
export const calcQueue = new Queue<CalcData, CalcResult>("calc", {
  connection,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "fixed", delay: 1000 },
    removeOnComplete: { count: 100 },
    removeOnFail: { count: 500 },
  },
});

// Filas pelo nome usado na URL (/jobs/:queue)
export const queues: Record<string, Queue> = {
  email: emailQueue,
  calc: calcQueue,
};
