import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { calcQueue, emailQueue } from "../queues";

// Painel web do bull-board para visualizar as filas.
const boardAdapter = new ExpressAdapter();
boardAdapter.setBasePath("/admin/queues");
createBullBoard({
  queues: [new BullMQAdapter(emailQueue), new BullMQAdapter(calcQueue)],
  serverAdapter: boardAdapter,
});

export const boardRoutes = boardAdapter.getRouter();
