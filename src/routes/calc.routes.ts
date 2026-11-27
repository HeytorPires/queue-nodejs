import { Router } from "express";
import type { CalcQueue } from "../queues/calcQueue";
import { createQueueRoutes } from "./queue.routes";

const DEFAULT_DURATION_MS = 5_000;

/** Recebe a fila de fora: ela é criada uma vez em src/app.ts e reaproveitada aqui. */
export function createCalcRoutes(calcQueue: CalcQueue) {
  const calcRoutes = Router();

  /**
   * Enfileira um cálculo pesado de CPU. A API responde na hora (202);
   * o cálculo roda depois, no worker, dentro de uma worker thread.
   */
  calcRoutes.post("/", async (req, res) => {
    const duration = Number(req.body?.durationMs);
    // Ausente ou inválido (NaN, 0, negativo) usa o padrão.
    const durationMs = duration > 0 ? duration : DEFAULT_DURATION_MS;

    const job = await calcQueue.add("calc", { durationMs });
    res.status(202).json({ jobId: job.id });
  });

  /** Enfileira vários cálculos para ver o pool de threads enchendo. */
  calcRoutes.post("/bulk", async (req, res) => {
    const count = Math.min(Number(req.body?.count ?? 6), 100);
    const duration = Number(req.body?.durationMs);
    const durationMs = duration > 0 ? duration : DEFAULT_DURATION_MS;

    const jobs = await calcQueue.addBulk(
      Array.from({ length: count }, () => ({ name: "calc", data: { durationMs } })),
    );

    res.status(202).json({ count: jobs.length, jobIds: jobs.map((job) => job.id) });
  });

  // contagem, detalhes e retry
  calcRoutes.use(createQueueRoutes(calcQueue));

  return calcRoutes;
}
