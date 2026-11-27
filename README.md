# queue-nodejs

API simples em Express + BullMQ (TypeScript) para entender como funcionam filas de jobs.
Usa também o `WorkerPool` (worker_threads) do projeto [worker-nodejs](https://github.com/HeytorPires/worker-nodejs) para jobs pesados de CPU.

## Por que usar fila?

Algumas tarefas são lentas ou instáveis (enviar e-mail, gerar relatório, chamar API externa).
Em vez de fazer o usuário esperar na requisição HTTP, a API **enfileira** um job e responde na hora (`202 Accepted`).
Um **worker** pega o job e executa em segundo plano. Aqui ele roda **no mesmo processo** da API (o `server.ts` importa o `worker.ts`), mas os dois continuam se falando só pelo Redis.

```
Cliente --HTTP--> API (produtor) --grava--> Redis <--lê-- Worker (consumidor) --executa--> handler
```

- **Produtor** (`src/routes.ts`): as rotas da API enfileiram jobs e consultam o estado deles. Não processam nada.
- **Redis**: armazena os jobs e seus estados. É o que conecta API e worker.
- **Consumidor** (`src/worker.ts`): escuta as filas e executa o handler de cada job. Retornar = sucesso; lançar erro = falha.

```
src/
  queues.ts        # conexão com o Redis e as filas (email, calc) com suas opções
  routes.ts        # produtor: rotas que enfileiram e consultam jobs + painel
  server.ts        # sobe o Express e os workers (um processo só) + graceful shutdown
  worker.ts        # consumidor: handlers das filas e logs
  threads/         # WorkerPool (worker_threads) usado pelo cálculo
```

## Duas filas, dois tipos de trabalho

| Fila | Tipo de trabalho | Onde roda |
|---|---|---|
| `email` | I/O (espera rede) | Direto no worker do BullMQ. Esperar não trava o event loop. |
| `calc` | CPU (cálculo pesado) | No `WorkerPool`, em worker threads. Se rodasse no worker do BullMQ, travaria o event loop e o worker nem conseguiria renovar o lock do job no Redis. |

Na fila `calc` existem duas camadas de fila:

```
BullMQ (Redis, concurrency 4)            WorkerPool (memória, 2 threads)
waiting --> active (até 4 jobs) --run()--> fila interna --> thread 1
                                                       \--> thread 2
```

1. **BullMQ**: guarda o job, faz retry, delay, prioridade e sobrevive a restart.
2. **WorkerPool** (`src/threads/worker-pool.ts`): distribui o cálculo entre um número fixo de threads, reaproveitadas entre jobs.

A concorrência do BullMQ (4) é maior que o pool (2) de propósito: 4 jobs ficam `active`, 2 rodam nas threads e 2 esperam na fila interna do pool. Os logs `[pool]` do worker mostram isso.

## Ciclo de vida de um job

```
add() --> waiting --> active --> completed
   |                    |
   | (delay)            +--> erro --> ainda tem tentativas? --sim--> delayed (backoff) --> waiting
   v                                                       --não--> failed
 delayed
```

## Conceitos usados no código

| Conceito | Onde | O que faz |
|---|---|---|
| `attempts: 3` | `queues.ts` | Tenta até 3 vezes antes de desistir |
| `backoff exponential` | `queues.ts` | Espera 1s, 2s, 4s... entre tentativas |
| `removeOnComplete/Fail` | `queues.ts` | Evita o Redis crescer para sempre |
| `delay` / `priority` | `POST /jobs/email` | Agenda para depois / fura a fila (1 = mais prioritário) |
| `concurrency` | `worker.ts` | Quantos jobs o processo pega ao mesmo tempo |
| `updateProgress` / `log` | `worker.ts` | Reporta progresso e registra logs no job |
| `WorkerPool` | `src/threads/` | Executa CPU pesado em threads sem travar o processo |
| Graceful shutdown | `server.ts` | Ctrl+C espera os jobs ativos terminarem e depois encerra as threads |

O handler de e-mail falha em ~30% das vezes de propósito, para você ver o retry acontecendo nos logs do worker.

## Como rodar

Requisitos: Node 20+ e Docker.

```bash
docker compose up -d      # sobe o Redis
npm install

npm run dev               # API + workers no mesmo processo
```

Painel visual das filas: http://localhost:3000/admin/queues

## Rotas

Requisições prontas em `http/jobs.http`, separadas por endpoint (extensão REST Client do VS Code).

As duas filas têm as mesmas rotas, trocando `email` por `calc`:

| Rota | O que faz |
|---|---|
| `POST /jobs/email` | Enfileira um e-mail `{ to, subject, delay?, priority? }` |
| `POST /jobs/email/bulk` | Enfileira vários e-mails `{ count }` |
| `POST /jobs/calc` | Enfileira um cálculo `{ durationMs? }` (padrão 5s) |
| `POST /jobs/calc/bulk` | Enfileira vários cálculos `{ count, durationMs? }` |
| `GET /jobs/:fila` | Contagem de jobs por estado |
| `GET /jobs/:fila/:id` | Detalhes do job (estado, progresso, tentativas, logs, resultado ou erro) |
| `POST /jobs/:fila/:id/retry` | Reprocessa um job em `failed` |

## Experimentos sugeridos

1. Envie um bulk de e-mails e veja no painel os jobs passando de `waiting` para `active` e `completed`.
2. Salve um arquivo no meio de um cálculo longo (`durationMs: 30000`): o `tsx watch` reinicia o processo e o job volta como stalled depois de ~30s.
3. Mude `concurrency` para 1 e compare o tempo do bulk.
4. Dê Ctrl+C no meio de um job e observe o graceful shutdown.
5. Envie `POST /jobs/calc/bulk` e acompanhe os logs `[pool]`: 4 jobs `active`, só 2 rodando nas threads.
6. Mude o tamanho do pool em `worker.ts` e compare o tempo total do bulk.
# queue-nodejs
