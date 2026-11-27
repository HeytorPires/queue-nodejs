import { Router } from "express";
import { emailRoutes } from "./routes/email.routes";
import { calcRoutes } from "./routes/calc.routes";
import { queueRoutes } from "./routes/queue.routes";
import { boardRoutes } from "./routes/board.routes";

// Raiz das rotas: cada prefixo aponta para o arquivo que cuida dele.
export const routes = Router();

routes.use("/jobs/email", emailRoutes); // criar e-mails
routes.use("/jobs/calc", calcRoutes); // criar cálculos
routes.use("/jobs/:queue", queueRoutes); // contagem, detalhes e retry de qualquer fila
routes.use("/admin/queues", boardRoutes); // painel
