import { parentPort, threadId } from "node:worker_threads";
import { calcService } from "../services/calc.service";
import type { CalcThreadData, CalcThreadResult } from "./types";

// A thread fica viva esperando tarefas: cada mensagem recebida é uma tarefa.
parentPort!.on("message", ({ durationMs }: CalcThreadData) => {
  const startTime = Date.now();
  const endTime = startTime + durationMs;

  const iterations = calcService(endTime, 0);

  const result: CalcThreadResult = {
    threadId,
    iterations,
    durationMs: Date.now() - startTime,
  };
  parentPort!.postMessage(result);
});
