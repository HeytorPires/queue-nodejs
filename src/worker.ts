import path from "node:path";
import { randomUUID } from "node:crypto";
import { Worker, type Job } from "bullmq";
import { calcQueue, connection, emailQueue, type CalcData, type CalcResult, type EmailData, type EmailResult } from "./queues";
import { WorkerPool } from "./threads/worker-pool";

/**
 * Lado CONSUMIDOR: fica escutando as filas no Redis, pega jobs em espera,
 * executa o handler e grava o resultado. Rode quantos processos quiser:
 * o Redis garante que cada job é entregue a um único worker por vez.
 *
 * No handler: retornar = sucesso; lançar erro = tentativa falhou
 * (se ainda houver tentativas, o BullMQ agenda um retry com backoff).
 */

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- E-mail: I/O, roda direto aqui ----------

const emailWorker = new Worker<EmailData, EmailResult>(
  emailQueue.name,
  async (job) => {
    const { to, subject } = job.data;
    await job.log(`Tentativa ${job.attemptsMade + 1} de enviar "${subject}" para ${to}`);

    // Simula o envio em etapas, reportando progresso (0-100).
    for (let step = 1; step <= 4; step++) {
      await sleep(500);
      await job.updateProgress(step * 25);
    }

    // ~30% de chance de falhar, para ver o retry acontecendo.
    if (Math.random() < 0.3) {
      throw new Error("Servidor SMTP indisponível (falha simulada)");
    }

    return { messageId: randomUUID(), sentAt: new Date().toISOString() };
  },
  { connection, concurrency: 3 }, // até 3 e-mails em paralelo
);

// ---------- Cálculo: CPU, vai para o pool de threads ----------

// Se o cálculo rodasse aqui, travaria o event loop e o worker nem conseguiria
// renovar o lock do job no Redis. Por isso vai para o WorkerPool (worker_threads).
// Rodando com tsx o arquivo é .ts; depois do build (dist/) é .js
const threadFile = path.resolve(__dirname, `threads/calc.thread${path.extname(__filename)}`);
const pool = new WorkerPool<CalcData, CalcResult>(threadFile, 2);

// concurrency 4 > 2 threads de propósito: 4 jobs ficam "active",
// 2 rodam nas threads e 2 esperam na fila interna do pool.
const calcWorker = new Worker<CalcData, CalcResult>(
  calcQueue.name,
  async (job) => {
    await job.log(`Enviando ${job.data.durationMs}ms de cálculo para o pool de threads`);
    const result = await pool.run(job.data);
    await job.log(`Calculado na thread ${result.threadId}: ${result.iterations} iterações`);
    return result;
  },
  { connection, concurrency: 4 },
);

// ---------- Logs dos eventos ----------

for (const worker of [emailWorker, calcWorker] as Worker[]) {
  const tag = `[${worker.name}]`;
  const attemptsOf = (job: Job) => job.opts.attempts ?? 1;

  worker.on("active", (job) => {
    console.log(`${tag} [active]    job ${job.id} (tentativa ${job.attemptsMade + 1}/${attemptsOf(job)})`);
  });
  worker.on("progress", (job, progress) => {
    console.log(`${tag} [progress]  job ${job.id}: ${JSON.stringify(progress)}%`);
  });
  worker.on("completed", (job, result) => {
    console.log(`${tag} [completed] job ${job.id}: ${JSON.stringify(result)}`);
  });
  worker.on("failed", (job, err) => {
    if (!job) return;
    const final = job.attemptsMade >= attemptsOf(job);
    console.log(
      `${tag} [failed]    job ${job.id} (${job.attemptsMade}/${attemptsOf(job)}): ${err.message}` +
        (final ? ' -> desistiu, foi para "failed"' : " -> vai tentar de novo"),
    );
  });
  worker.on("error", (err) => console.error(`${tag} [error]`, err));

  console.log(`${tag} escutando a fila...`);
}

// ---------- Graceful shutdown ----------

// Ctrl+C: para de pegar jobs novos, espera os que estão em andamento
// terminarem e depois encerra as threads.
async function shutdown(signal: string) {
  console.log(`\n${signal} recebido, encerrando workers...`);
  await Promise.all([emailWorker.close(), calcWorker.close()]);
  await pool.close();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
