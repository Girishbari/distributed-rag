import { randomUUID } from "node:crypto";
import express, { Router } from "express";
import { PDFDocument } from "pdf-lib";
import { database } from "./database";
import { requireUser } from "./auth";
import { deleteFolder, fileKeys, putFile } from "./storage";
import { jobQueue, PROCESS_DOCUMENT_QUEUE, RETRY_OPTIONS } from "./worker";

export const MAX_DOCUMENTS = 10;
export const MAX_PAGES = 50;

export const documentsRouter = Router();
documentsRouter.use(requireUser);

const DOCUMENT_COLUMNS = `
  d.id, d.name, d.status, d.created_at,
  coalesce(json_agg(json_build_object(
    'id', v.id,
    'versionNumber', v.version_number,
    'status', v.status,
    'pageCount', v.page_count,
    'pagesDone', v.pages_done,
    'errorMessage', v.error_message,
    'isActive', v.id = d.active_version_id
  ) order by v.version_number desc) filter (where v.id is not null), '[]') as versions`;

documentsRouter.get("/", async (_request, response) => {
  const result = await database.query(
    `select ${DOCUMENT_COLUMNS}
     from documents d left join document_logs v on v.document_id = d.id
     where d.owner_id = $1 and d.status = 'active'
     group by d.id order by d.created_at desc`,
    [response.locals.userId]
  );
  response.json(result.rows);
});

documentsRouter.get("/:id", async (request, response) => {
  const result = await database.query(
    `select ${DOCUMENT_COLUMNS}
     from documents d left join document_logs v on v.document_id = d.id
     where d.owner_id = $1 and d.id = $2 and d.status = 'active'
     group by d.id`,
    [response.locals.userId, request.params.id]
  );
  if (result.rowCount === 0) return response.status(404).json({ error: "Document not found." });
  response.json(result.rows[0]);
});

const readPdfBody = express.raw({ type: "application/pdf", limit: "20mb" });

/**
 * Adds a new document. The browser sends the PDF itself as the request body
 * (Content-Type application/pdf, file name in the X-File-Name header).
 */
documentsRouter.post("/", readPdfBody, async (request, response) => {
  const ownerId = response.locals.userId;
  const count = await database.query("select count(*)::int as total from documents where owner_id = $1", [ownerId]);
  if (count.rows[0].total >= MAX_DOCUMENTS) {
    return response.status(429).json({ error: `You have ${MAX_DOCUMENTS} documents, the most allowed. Delete one first.` });
  }
  const name = (decodeURIComponent(request.get("x-file-name") ?? "").trim() || "Untitled.pdf").slice(0, 200);
  await addVersion(request.body, ownerId, randomUUID(), name, response);
});

/**
 * Adds a new version of an existing document. The current version keeps answering until this one is ready.
 */
documentsRouter.post("/:id/versions", readPdfBody, async (request, response) => {
  const ownerId = response.locals.userId;
  const found = await database.query("select id from documents where owner_id = $1 and id = $2 and status = 'active'", [
    ownerId,
    request.params.id,
  ]);
  if (found.rowCount === 0) return response.status(404).json({ error: "Document not found." });
  await addVersion(request.body, ownerId, request.params.id, null, response);
});

/**
 * Checks the PDF, stores it, then in one transaction records the version (and the document, when new)
 * and queues the processing job, so a stored version always has a job and a job always has a version.
 * @param name the new document's name, or null when adding a version to an existing document
 */
async function addVersion(pdf: unknown, ownerId: string, documentId: string, name: string | null, response: express.Response) {
  if (!Buffer.isBuffer(pdf) || pdf.length === 0) {
    return response.status(400).json({ error: "Send the PDF file as the request body." });
  }
  let pageCount: number;
  try {
    pageCount = (await PDFDocument.load(pdf)).getPageCount();
  } catch {
    return response.status(400).json({ error: "That file could not be read as a PDF. If it is password-protected, remove the password first." });
  }
  if (pageCount > MAX_PAGES) {
    return response.status(413).json({ error: `That PDF has ${pageCount} pages; the most allowed is ${MAX_PAGES}.` });
  }

  const versionId = randomUUID();
  const fileKey = fileKeys.original(ownerId, documentId, versionId);
  await putFile(fileKey, pdf, "application/pdf");

  const client = await database.connect();
  try {
    await client.query("begin");
    if (name) {
      await client.query("insert into documents (id, owner_id, name) values ($1, $2, $3)", [documentId, ownerId, name]);
    }
    const inserted = await client.query(
      `insert into document_logs (id, document_id, owner_id, version_number, file_key, page_count)
       select $1, $2, $3, coalesce(max(version_number), 0) + 1, $4, $5 from document_logs where document_id = $2
       returning version_number`,
      [versionId, documentId, ownerId, fileKey, pageCount]
    );
    await jobQueue.send(PROCESS_DOCUMENT_QUEUE, { versionId }, { ...RETRY_OPTIONS, db: { executeSql: (text, values) => client.query(text, values) } });
    await client.query("commit");
    response.status(201).json({ documentId, versionId, versionNumber: inserted.rows[0].version_number, status: "processing" });
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Deletes a document in one transaction: its versions and chunks go with it (foreign-key cascade),
 * and every answer that quoted it is redacted, so no copy of its text survives. Its files are then removed from storage.
 * ponytail: file removal is best effort after the commit; a failure leaves orphan files (logged).
 * Upgrade path: status 'deleting' plus a retried pg-boss cleanup job, as the design describes.
 */
documentsRouter.delete("/:id", async (request, response) => {
  const client = await database.connect();
  try {
    await client.query("begin");
    const deleted = await client.query("delete from documents where owner_id = $1 and id = $2 returning id", [
      response.locals.userId,
      request.params.id,
    ]);
    if (deleted.rowCount === 0) {
      await client.query("rollback");
      return response.status(404).json({ error: "Document not found." });
    }
    await client.query(
      `update messages set status = 'redacted', answer = null, citations = '[]'
       where owner_id = $1 and citations @> $2::jsonb`,
      [response.locals.userId, JSON.stringify([{ documentId: request.params.id }])]
    );
    await client.query("commit");
    response.status(202).json({ id: request.params.id });
    deleteFolder(fileKeys.documentFolder(response.locals.userId, request.params.id)).catch((error) =>
      console.error(`could not remove files of document ${request.params.id}`, error)
    );
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
});
