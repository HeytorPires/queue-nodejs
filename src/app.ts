import express from "express";
import { createEmailQueue } from "./queues/emailQueue";
import { createCalcQueue } from "./queues/calcQueue";
import { createRoutes } from "./routes";

// Dependências: criadas uma única vez aqui e passadas para quem precisa.
const emailQueue = createEmailQueue();
const calcQueue = createCalcQueue();

export const app = express();

app.use(express.json());
app.use(createRoutes({ emailQueue, calcQueue }));
