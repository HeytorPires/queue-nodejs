// Contrato entre a thread principal e a worker thread.
// Fica num arquivo só de tipos para os dois lados importarem sem executar o calc.thread.ts.

// O que a thread principal envia para a thread (pool.run)
export type CalcThreadData = {
  durationMs: number;
};

// O que a thread devolve (parentPort.postMessage)
export type CalcThreadResult = {
  threadId: number;
  iterations: number;
  durationMs: number;
};
