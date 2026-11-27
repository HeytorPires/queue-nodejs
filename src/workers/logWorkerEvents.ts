import type { Worker } from "bullmq";

/** Loga os eventos de um worker do BullMQ, com o nome da fila na frente. */
export function logWorkerEvents<TData, TResult>(
  worker: Worker<TData, TResult>,
  describe: (job: { data: TData }) => string,
) {
  const tag = `[${worker.name}]`;

  worker.on("active", (job) => {
    console.log(`${tag} [active]    job ${job.id} -> ${describe(job)} (tentativa ${job.attemptsMade + 1})`);
  });

  worker.on("progress", (job, progress) => {
    console.log(`${tag} [progress]  job ${job.id}: ${JSON.stringify(progress)}%`);
  });

  worker.on("completed", (job, result) => {
    console.log(`${tag} [completed] job ${job.id}: ${JSON.stringify(result)}`);
  });

  worker.on("failed", (job, err) => {
    if (!job) return;
    const attempts = job.opts.attempts ?? 1;
    const final = job.attemptsMade >= attempts;
    console.log(
      `${tag} [failed]    job ${job.id} (${job.attemptsMade}/${attempts}): ${err.message}` +
        (final ? ' -> desistiu, foi para "failed"' : " -> vai tentar de novo"),
    );
  });

  worker.on("error", (err) => console.error(`${tag} [error]`, err));

  console.log(`${tag} escutando a fila...`);
}
