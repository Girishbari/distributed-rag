import Anthropic from "@anthropic-ai/sdk";
import { PDFDocument } from "pdf-lib";
import { chunkPages, type PageMarkdown } from "./chunking";
import { database } from "./database";
import { embedTexts } from "./embeddings";
import { generateText } from "./gemini";
import { deleteFolder, fileKeys, getFile, putFile } from "./storage";

const anthropic = new Anthropic();
const PAGES_IN_PARALLEL = 5;
const BLANK_PAGE = "BLANK PAGE";

const CONVERT_INSTRUCTIONS = `Convert this one PDF page to Markdown.
- Copy every word exactly as printed. Do not summarise, translate, reorder or correct anything.
- Mark the page's headings with #, ## and ### by their level.
- Write tables as Markdown tables, one row per line, every cell kept.
- For each chart or diagram write [Figure: what it shows, every number and label]. Skip logos and decoration.
- Leave out running headers, footers and page numbers.
- If the page has no readable text, reply with exactly: ${BLANK_PAGE}
Reply with the Markdown only.`;

/**
 * A failure whose message is written for the person who uploaded the file; the library shows it as it is.
 * Any other error (network, credentials, a bug) is shown as a generic message instead.
 */
export class ProcessingError extends Error {}

type VersionRow = { id: string; document_id: string; owner_id: string; file_key: string; version_number: number };

/**
 * Turns one uploaded version into searchable chunks:
 * PDF → one Markdown file per page (Claude or Gemini, checkpointed to storage) → chunks → embeddings →
 * one transaction that saves the chunks, marks the version ready and makes it the document's active version.
 * Safe to run again after a crash: converted pages are read back from their checkpoints instead of paying twice.
 * @param versionId the document_logs row to process
 */
export async function processVersion(versionId: string) {
  const found = await database.query<VersionRow>(
    "select id, document_id, owner_id, file_key, version_number from document_logs where id = $1 and status = 'processing'",
    [versionId]
  );
  const version = found.rows[0];
  if (!version) return;

  const pdf = await getFile(version.file_key);
  if (!pdf) throw new ProcessingError("The uploaded file is missing. Upload it again.");
  const source = await PDFDocument.load(pdf);
  const pageCount = source.getPageCount();
  await database.query("update document_logs set page_count = $2, pages_done = 0 where id = $1", [versionId, pageCount]);

  const pages: PageMarkdown[] = new Array(pageCount);
  let nextPage = 0;
  await Promise.all(
    Array.from({ length: PAGES_IN_PARALLEL }, async () => {
      while (nextPage < pageCount) {
        const pageIndex = nextPage++;
        pages[pageIndex] = { pageNumber: pageIndex + 1, markdown: await convertPage(source, pageIndex, version.file_key) };
        await database.query("update document_logs set pages_done = pages_done + 1 where id = $1", [versionId]);
      }
    })
  );

  const chunks = chunkPages(pages);
  if (chunks.length === 0) throw new ProcessingError("No readable text was found in this PDF.");
  const embeddings = await embedTexts(
    chunks.map((chunk) => (chunk.headingPath ? `${chunk.headingPath}\n\n${chunk.content}` : chunk.content)),
    "document"
  );

  const replaced = await switchToVersion(version, chunks, embeddings);
  for (const oldVersionId of replaced) {
    deleteFolder(fileKeys.versionFolder(version.owner_id, version.document_id, oldVersionId)).catch((error) =>
      console.error(`could not remove files of version ${oldVersionId}`, error)
    );
  }
}

/**
 * Converts one page with the conversion model, or reads it back if an earlier attempt already converted it.
 * @returns the page's Markdown; empty for a blank page
 */
async function convertPage(source: PDFDocument, pageIndex: number, fileKey: string): Promise<string> {
  const checkpointKey = fileKeys.page(fileKey, pageIndex + 1);
  const saved = await getFile(checkpointKey);
  if (saved) return new TextDecoder().decode(saved);

  const single = await PDFDocument.create();
  const [page] = await single.copyPages(source, [pageIndex]);
  single.addPage(page);
  const pageBase64 = Buffer.from(await single.save()).toString("base64");

  const { text: reply, stopped } = await readPdfPage(process.env.CONVERT_MODEL ?? "claude-haiku-5-5", pageBase64);
  if (stopped === "too_long") throw new ProcessingError(`Page ${pageIndex + 1} has more text than one conversion can hold.`);
  if (stopped === "declined") throw new ProcessingError(`Page ${pageIndex + 1} could not be converted.`);

  const text = reply.trim();
  const markdown = text === BLANK_PAGE ? "" : text;
  await putFile(checkpointKey, markdown, "text/markdown");
  return markdown;
}

/**
 * Sends one single-page PDF to the conversion model. The model name picks the provider:
 * `gemini-*` goes to Google's Gemini API, anything else (`claude-*`) to Anthropic.
 * @returns the reply text, and whether the model finished, ran out of room, or declined
 */
async function readPdfPage(model: string, pageBase64: string): Promise<{ text: string; stopped: "done" | "too_long" | "declined" }> {
  if (model.startsWith("gemini")) {
    const { text, finishReason } = await generateText(model, CONVERT_INSTRUCTIONS, [
      { inlineData: { mimeType: "application/pdf", data: pageBase64 } },
      { text: "Convert this page." },
    ]);
    return { text, stopped: finishReason === "STOP" ? "done" : finishReason === "MAX_TOKENS" ? "too_long" : "declined" };
  }

  const response = await anthropic.messages.create({
    model,
    max_tokens: 16000,
    output_config: { effort: "low" },
    system: CONVERT_INSTRUCTIONS,
    messages: [
      {
        role: "user",
        content: [
          { type: "document", source: { type: "base64", media_type: "application/pdf", data: pageBase64 } },
          { type: "text", text: "Convert this page." },
        ],
      },
    ],
  });
  const text = response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
  return {
    text,
    stopped: response.stop_reason === "max_tokens" ? "too_long" : response.stop_reason === "refusal" ? "declined" : "done",
  };
}

/**
 * The version switch, in one transaction: save the chunks, mark the version ready,
 * make it active unless a newer version is already active, and delete every older version (their chunks go with them).
 * Search only reads chunks of the active version, so answers never mix two versions.
 * @returns ids of the versions that were deleted, so their files can be removed
 */
export async function switchToVersion(
  version: VersionRow,
  chunks: ReturnType<typeof chunkPages>,
  embeddings: number[][]
): Promise<string[]> {
  const client = await database.connect();
  try {
    await client.query("begin");
    const stillThere = await client.query("select id from document_logs where id = $1 for update", [version.id]);
    if (stillThere.rowCount === 0) {
      await client.query("rollback");
      return [];
    }

    await client.query(
      `insert into chunks (document_log_id, owner_id, page_number, heading_path, content, embedding)
       select $1, $2, page_number, heading_path, content, embedding::vector
       from unnest($3::int[], $4::text[], $5::text[], $6::text[]) as rows (page_number, heading_path, content, embedding)`,
      [
        version.id,
        version.owner_id,
        chunks.map((chunk) => chunk.pageNumber),
        chunks.map((chunk) => chunk.headingPath),
        chunks.map((chunk) => chunk.content),
        embeddings.map((vector) => `[${vector.join(",")}]`),
      ]
    );
    await client.query("update document_logs set status = 'ready', error_message = null where id = $1", [version.id]);
    await client.query(
      `update documents d set active_version_id = $2
       where d.id = $1 and (d.active_version_id is null
         or (select version_number from document_logs where id = d.active_version_id) < $3)`,
      [version.document_id, version.id, version.version_number]
    );
    const deleted = await client.query<{ id: string }>(
      `delete from document_logs v using documents d
       where v.document_id = $1 and d.id = v.document_id and v.id <> d.active_version_id and v.status <> 'processing'
         and v.version_number < (select version_number from document_logs where id = d.active_version_id)
       returning v.id`,
      [version.document_id]
    );
    await client.query("commit");
    return deleted.rows.map((row) => row.id);
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Records why a version failed, in words the library can show as they are.
 */
export async function markVersionFailed(versionId: string, error: unknown) {
  const message = error instanceof ProcessingError ? error.message : "Processing failed. Upload it again to retry.";
  await database.query("update document_logs set status = 'failed', error_message = $2 where id = $1 and status = 'processing'", [
    versionId,
    message.slice(0, 300),
  ]);
}
