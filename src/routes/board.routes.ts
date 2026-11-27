import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import type { Queue } from "bullmq";

/** Painel web do bull-board para visualizar as filas. */
export function createBoardRoutes(basePath: string, queues: Queue[]) {
  const boardAdapter = new ExpressAdapter();
  boardAdapter.setBasePath(basePath);
  createBullBoard({
    queues: queues.map((queue) => new BullMQAdapter(queue)),
    serverAdapter: boardAdapter,
  });
  return boardAdapter.getRouter();
}
