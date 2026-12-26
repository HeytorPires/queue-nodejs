import express from "express";
import { routes } from "./routes";
import { handleShutdown } from "./shutdown";
import "./worker"; // importa o arquivo para subir os workers neste processo
import { closeWorkers } from "./worker";

// Um processo só: a API (produtor) e os workers (consumidor) rodam juntos.
// Mesmo assim, os dois continuam se falando só pelo Redis.
const app = express();
app.use(express.json());
app.use(routes);

const port = 3000;
const server = app.listen(port, () => {
  console.log(`API rodando em http://localhost:${port}`);
  console.log(`Painel das filas em http://localhost:${port}/admin/queues`);
});

handleShutdown(server, closeWorkers);
