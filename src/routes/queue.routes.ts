import { Router } from "express";
import type { Queue } from "bullmq";
import { queues } from "../queues";

/**
 * Rotas comuns a qualquer fila: contagem por estado, detalhes e retry.
 * Montadas em /jobs/:queue; mergeParams deixa ler o :queue do prefixo.
 */
export const queueRoutes = Router({ mergeParams: true });

/** Descobre a fila pelo :queue da URL; responde 404 se não existir. */
queueRoutes.use((req, res, next) => {
  const queue = queues[(req.params as { queue: string }).queue];
  if (!queue) {
    res.status(404).json({ error: "Fila não encontrada" });
    return;
  }
  res.locals.queue = queue;
  next();
});

/** Quantidade de jobs em cada estado. */
queueRoutes.get("/", async (_req, res) => {
  const queue: Queue = res.locals.queue;
  const counts = await queue.getJobCounts(
    "waiting",
    "delayed",
    "prioritized",
    "active",
    "completed",
    "failed",
  );
  res.json(counts);
});

/** Detalhes de um job: estado, progresso, tentativas, resultado ou erro. */
queueRoutes.get("/:id", async (req, res) => {
  const queue: Queue = res.locals.queue;
  const job = await queue.getJob(req.params.id);

  if (!job) {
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
queueRoutes.post("/:id/retry", async (req, res) => {
  const queue: Queue = res.locals.queue;
  const job = await queue.getJob(req.params.id);

  if (!job) {
    res.status(404).json({ error: "Job não encontrado" });
    return;
  }

  if (!(await job.isFailed())) {
    res.status(409).json({ error: 'Só jobs com estado "failed" podem ser reprocessados.' });
    return;
  }

  await job.retry();
  res.status(202).json({ jobId: job.id, state: await job.getState() });
});
