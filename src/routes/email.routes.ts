import { Router } from "express";
import type { EmailQueue } from "../queues/emailQueue";
import { createQueueRoutes } from "./queue.routes";

/** Recebe a fila de fora: ela é criada uma vez em src/app.ts e reaproveitada aqui. */
export function createEmailRoutes(emailQueue: EmailQueue) {
  const emailRoutes = Router();

  /** Enfileira um e-mail. A API responde na hora (202); o envio acontece depois, no worker. */
  emailRoutes.post("/", async (req, res) => {
    const { to, subject, delay, priority } = req.body ?? {};

    if (typeof to !== "string" || typeof subject !== "string") {
      res.status(400).json({ error: 'Campos "to" e "subject" são obrigatórios (string).' });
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

  /** Enfileira vários jobs de uma vez, para observar a concorrência do worker. */
  emailRoutes.post("/bulk", async (req, res) => {
    const count = Math.min(Number(req.body?.count ?? 10), 1000);

    const jobs = await emailQueue.addBulk(
      Array.from({ length: count }, (_, i) => ({
        name: "send-email",
        data: { to: `user${i + 1}@example.com`, subject: `Mensagem em massa #${i + 1}` },
      })),
    );

    res.status(202).json({ count: jobs.length, jobIds: jobs.map((job) => job.id) });
  });

  // contagem, detalhes e retry
  emailRoutes.use(createQueueRoutes(emailQueue));

  return emailRoutes;
}
