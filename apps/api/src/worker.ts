import { PgBoss } from "pg-boss";
import { markVersionFailed, processVersion } from "./processing";

export const PROCESS_DOCUMENT_QUEUE = "process-document";
export const RETRY_OPTIONS = { retryLimit: 2, retryDelay: 30, retryBackoff: true };

export const jobQueue = new PgBoss(process.env.DATABASE_URL!);
jobQueue.on("error", console.error);

/**
 * Starts pg-boss and makes sure the queues exist. Both the API (to send jobs)
 * and the worker (to take them) call this.
 */
export async function startJobQueue() {
  await jobQueue.start();
  await jobQueue.createQueue(PROCESS_DOCUMENT_QUEUE);
}

/**
 * Takes document-processing jobs off the Postgres queue.
 * Runs as its own process locally, and inside the API process on Render's free tier (RUN_WORKER=true).
 * A failed job is retried twice (pages already converted are reused); after the last try the version is marked failed.
 */
export async function startWorker() {
  await jobQueue.work<{ versionId: string }>(PROCESS_DOCUMENT_QUEUE, { includeMetadata: true }, async ([job]) => {
    try {
      await processVersion(job.data.versionId);
    } catch (error) {
      console.error(`processing version ${job.data.versionId} failed (try ${job.retryCount + 1})`, error);
      if (job.retryCount >= RETRY_OPTIONS.retryLimit) await markVersionFailed(job.data.versionId, error);
      throw error;
    }
  });
  console.log("worker is waiting for jobs");
}
