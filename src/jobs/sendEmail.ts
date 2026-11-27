import type { Job } from "bullmq";

/** Dados que viajam dentro do job (precisam ser serializáveis em JSON). */
export interface SendEmailData {
  to: string;
  subject: string;
}

/** Resultado retornado pelo job; fica salvo em `job.returnvalue`. */
export interface SendEmailResult {
  messageId: string;
  sentAt: string;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Handler do job: é a função que o worker executa para cada job.
 * Simula um envio de e-mail lento e que falha às vezes, para você ver
 * progresso, retry e backoff acontecendo.
 */
export async function sendEmail(job: Job<SendEmailData, SendEmailResult>): Promise<SendEmailResult> {
  const { to, subject } = job.data;

  await job.log(`Tentativa ${job.attemptsMade + 1} de enviar "${subject}" para ${to}`);

  // Simula trabalho em etapas, reportando progresso (0-100).
  for (let step = 1; step <= 4; step++) {
    await sleep(500);
    await job.updateProgress(step * 25);
  }

  // ~30% de chance de falhar. Lançar erro = job falhou nesta tentativa.
  // Se ainda houver tentativas (opção `attempts`), o BullMQ agenda um retry com backoff.
  if (Math.random() < 0.3) {
    throw new Error("Servidor SMTP indisponível (falha simulada)");
  }

  return { messageId: `msg-${job.id}`, sentAt: new Date().toISOString() };
}
