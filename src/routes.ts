import { Router } from "express";
import type { EmailQueue } from "./queues/emailQueue";
import type { CalcQueue } from "./queues/calcQueue";
import { createEmailRoutes } from "./routes/email.routes";
import { createCalcRoutes } from "./routes/calc.routes";
import { createBoardRoutes } from "./routes/board.routes";

export type RoutesDependencies = {
  emailQueue: EmailQueue;
  calcQueue: CalcQueue;
};

// Raiz das rotas: cada prefixo aponta para o arquivo que cuida dele.
export function createRoutes({ emailQueue, calcQueue }: RoutesDependencies) {
  const routes = Router();

  routes.use("/jobs/email", createEmailRoutes(emailQueue));
  routes.use("/jobs/calc", createCalcRoutes(calcQueue));
  routes.use(
    "/admin/queues",
    createBoardRoutes("/admin/queues", [emailQueue, calcQueue]),
  );

  return routes;
}
