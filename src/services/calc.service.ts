// Cálculo pesado de CPU: se rodasse na thread principal, travaria o processo inteiro.
// Por isso é executado dentro de uma worker thread (src/threads/calc.thread.ts).
export const calcService = (endTime: number, iterations: number): number => {
  while (Date.now() < endTime) {
    Math.sqrt(Math.random() * 1_000_000);
    iterations++;
  }
  return iterations;
};
