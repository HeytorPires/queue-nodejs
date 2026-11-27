import { Router } from "express";
import type { Queue } from "bullmq";

/**
 * Rotas comuns a qualquer fila: contagem por estado, detalhes e retry.
 * Recebe a fila de fora para ser reaproveitada por e-mail e cálculo.
 */
export function createQueueRoutes(queue: Queue) {
  const routes = Router();

  /** Quantidade de jobs em cada estado. */
  routes.get("/", async (_req, res) => {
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
  routes.get("/:id", async (req, res) => {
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
  routes.post("/:id/retry", async (req, res) => {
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

  return routes;
}
