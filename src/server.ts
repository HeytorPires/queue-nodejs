import express from "express";
import { routes } from "./routes";

const app = express();
app.use(express.json());
app.use(routes);

const port = 3000;
app.listen(port, () => {
  console.log(`API rodando em http://localhost:${port}`);
  console.log(`Painel das filas em http://localhost:${port}/admin/queues`);
});
