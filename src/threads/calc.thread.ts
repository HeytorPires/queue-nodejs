import { parentPort, threadId } from "node:worker_threads";
import type { CalcThreadData, CalcThreadResult } from "./types";

// Cálculo pesado de CPU: se rodasse na thread principal, travaria o processo inteiro.
// Por isso roda aqui, dentro de uma worker thread.
// A thread fica viva esperando tarefas: cada mensagem recebida é uma tarefa.
parentPort!.on("message", ({ durationMs }: CalcThreadData) => {
  const startTime = Date.now();
  const endTime = startTime + durationMs;
  let iterations = 0;

  while (Date.now() < endTime) {
    Math.sqrt(Math.random() * 1_000_000);
    iterations++;
  }

  const result: CalcThreadResult = {
    threadId,
    iterations,
    durationMs: Date.now() - startTime,
  };
  parentPort!.postMessage(result);
});
