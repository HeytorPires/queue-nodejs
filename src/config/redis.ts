import type { ConnectionOptions } from "bullmq";

/**
 * Conexão com o Redis compartilhada pela API (produtor) e pelo worker (consumidor).
 * O Redis é o "meio de campo": a API grava jobs nele e o worker lê de lá.
 */
export const redisConnection: ConnectionOptions = {
  host: "localhost",
  port: 6379,
  // Obrigatório para Workers no BullMQ: comandos bloqueantes não podem dar timeout por retry.
  maxRetriesPerRequest: null,
};
