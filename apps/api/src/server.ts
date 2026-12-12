import express, { type ErrorRequestHandler } from "express";
import { authRouter } from "./auth";
import { database, runMigrations } from "./database";
import { documentsRouter } from "./documents";
import { messagesRouter } from "./messages";
import { ensureBucket } from "./storage";
import { startJobQueue, startWorker } from "./worker";

const app = express();
app.use(express.json());

app.get("/health", async (_request, response) => {
  await database.query("select 1");
  response.json({ status: "ok" });
});

app.use("/auth", authRouter);
app.use("/documents", documentsRouter);
app.use("/messages", messagesRouter);

/**
 * Answers every unhandled error as JSON the web app can show. An over-size upload (413 from the body reader)
 * gets its own message; anything else is logged and answered with a generic one.
 */
const handleError: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error.status === 413) return response.status(413).json({ error: "That file is over 20 MB. Split it or compress it first." });
  console.error(error);
  response.status(500).json({ error: "Something went wrong. Try again." });
};
app.use(handleError);

await runMigrations();
await ensureBucket();
await startJobQueue();
if (process.env.RUN_WORKER === "true") await startWorker();

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => console.log(`api listening on http://localhost:${port}`));
