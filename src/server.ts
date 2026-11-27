import { app } from "./app";

const port = 3000;
app.listen(port, () => {
  console.log(`API rodando em http://localhost:${port}`);
  console.log(`Painel das filas em http://localhost:${port}/admin/queues`);
});
