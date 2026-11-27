import { Router } from "express";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { calcQueue, emailQueue, queues } from "./queues";

// Lado PRODUTOR: as rotas só colocam jobs na fila e consultam o estado deles.
// Quem processa é o worker (src/worker.ts), em outro processo.
export const routes = Router();

const DEFAULT_DURATION_MS = 5_000;

// Ausente ou inválido (NaN, 0, negativo) usa o padrão.
const parseDuration = (value: unknown) =>
  Number(value) > 0 ? Number(value) : DEFAULT_DURATION_MS;

// ---------- E-mail ----------

/** Enfileira um e-mail. A API responde na hora (202); o envio acontece depois, no worker. */
routes.post("/jobs/email", async (req, res) => {
  const { to, subject, delay, priority } = req.body ?? {};

  if (typeof to !== "string" || typeof subject !== "string") {
    res
      .status(400)
      .json({ error: 'Campos "to" e "subject" são obrigatórios (string).' });
    return;
  }

  const job = await emailQueue.add(
    "send-email", // nome do job (útil quando a mesma fila tem tipos diferentes)
    { to, subject },
    {
      delay: typeof delay === "number" ? delay : undefined, // ms até o job ficar disponível
      priority: typeof priority === "number" ? priority : undefined, // 1 = mais prioritário
    },
  );

  res.status(202).json({ jobId: job.id });
});

/** Enfileira vários e-mails de uma vez, para observar a concorrência do worker. */
routes.post("/jobs/email/bulk", async (req, res) => {
  const count = Math.min(Number(req.body?.count) || 10, 1000);

  const jobs = await emailQueue.addBulk(
    Array.from({ length: count }, (_, i) => ({
      name: "send-email",
      data: {
        to: `user${i + 1}@example.com`,
        subject: `Mensagem em massa #${i + 1}`,
      },
    })),
  );

  res
    .status(202)
    .json({ count: jobs.length, jobIds: jobs.map((job) => job.id) });
});

// ---------- Cálculo ----------

/** Enfileira um cálculo pesado de CPU. Roda depois, no worker, numa worker thread. */
routes.post("/jobs/calc", async (req, res) => {
  const job = await calcQueue.add("calc", {
    durationMs: parseDuration(req.body?.durationMs),
  });
  res.status(202).json({ jobId: job.id });
});

/** Enfileira vários cálculos para ver o pool de threads enchendo. */
routes.post("/jobs/calc/bulk", async (req, res) => {
  const count = Math.min(Number(req.body?.count) || 6, 100);
  const durationMs = parseDuration(req.body?.durationMs);

  const jobs = await calcQueue.addBulk(
    Array.from({ length: count }, () => ({
      name: "calc",
      data: { durationMs },
    })),
  );

  res
    .status(202)
    .json({ count: jobs.length, jobIds: jobs.map((job) => job.id) });
});

// ---------- Qualquer fila ----------

/** Quantidade de jobs em cada estado. */
routes.get("/jobs/:queue", async (req, res) => {
  const queue = queues[req.params.queue];
  if (!queue) {
    res.status(404).json({ error: "Fila não encontrada" });
    return;
  }

  res.json(
    await queue.getJobCounts(
      "waiting",
      "delayed",
      "prioritized",
      "active",
      "completed",
      "failed",
    ),
  );
});

/** Detalhes de um job: estado, progresso, tentativas, resultado ou erro. */
routes.get("/jobs/:queue/:id", async (req, res) => {
  const queue = queues[req.params.queue];
  const job = await queue?.getJob(req.params.id);
  if (!queue || !job) {
    res.status(404).json({ error: "Job não encontrado" });
    return;
  }

  const { logs } = await queue.getJobLogs(req.params.id);

  res.json({
    id: job.id,
    name: job.name,
    data: job.data,
    state: await job.getState(),
    progress: job.progress,
    attemptsMade: job.attemptsMade,
    returnvalue: job.returnvalue,
    failedReason: job.failedReason,
    logs,
    createdAt: new Date(job.timestamp).toISOString(),
    finishedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
  });
});

/** Reprocessa um job que terminou em "failed". */
routes.post("/jobs/:queue/:id/retry", async (req, res) => {
  const job = await queues[req.params.queue]?.getJob(req.params.id);
  if (!job) {
    res.status(404).json({ error: "Job não encontrado" });
    return;
  }

  if (!(await job.isFailed())) {
    res
      .status(409)
      .json({ error: 'Só jobs com estado "failed" podem ser reprocessados.' });
    return;
  }

  await job.retry();
  res.status(202).json({ jobId: job.id, state: await job.getState() });
});

// ---------- Painel ----------

// Painel web para visualizar as filas: http://localhost:3000/admin/queues
const board = new ExpressAdapter();
board.setBasePath("/admin/queues");
createBullBoard({
  queues: [new BullMQAdapter(emailQueue), new BullMQAdapter(calcQueue)],
  serverAdapter: board,
});
routes.use("/admin/queues", board.getRouter());
