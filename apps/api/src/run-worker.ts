import { runMigrations } from "./database";
import { startJobQueue, startWorker } from "./worker";

await runMigrations();
await startJobQueue();
await startWorker();
