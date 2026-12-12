import { Router, type Response } from "express";
import { database } from "./database";
import { requireUser } from "./auth";
import { answerQuestion } from "./answering";

export const messagesRouter = Router();
messagesRouter.use(requireUser);

const MAX_QUESTION_LENGTH = 1000;

messagesRouter.get("/", async (_request, response) => {
  const result = await database.query(
    `select m.id, m.question, m.status, m.answer, m.citations, m.created_at,
       coalesce((
         select bool_or((c->>'versionNumber')::int < v.version_number)
         from jsonb_array_elements(m.citations) c
         join documents d on d.id = (c->>'documentId')::uuid
         join document_logs v on v.id = d.active_version_id
       ), false) as from_older_version
     from messages m
     where m.owner_id = $1
     order by m.created_at asc
     limit 100`,
    [response.locals.userId]
  );
  response.json(result.rows);
});

messagesRouter.post("/", async (request, response) => {
  const question = typeof request.body?.question === "string" ? request.body.question.trim() : "";
  if (!question) return response.status(400).json({ error: "Type a question first." });
  if (question.length > MAX_QUESTION_LENGTH) {
    return response.status(400).json({ error: `Keep questions under ${MAX_QUESTION_LENGTH} characters.` });
  }
  const inserted = await database.query("insert into messages (owner_id, question) values ($1, $2) returning id", [
    response.locals.userId,
    question,
  ]);
  response.status(201).json({ messageId: inserted.rows[0].id });
});

/**
 * Writes one Server-Sent Event: a named event with a JSON payload.
 */
function sendEvent(response: Response, event: string, data: object) {
  response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

/**
 * Streams progress for one question, then its final result, over SSE.
 * A message that already has a result is replayed straight away, so a dropped connection never pays twice.
 * The result is saved before it is sent. If answering fails (model or network), the message is marked failed
 * with a plain "try again" reason.
 * ponytail: two tabs opening the same pending message both answer it; add a claim column if that ever matters.
 */
messagesRouter.get("/:id/events", async (request, response) => {
  const ownerId = response.locals.userId;
  const found = await database.query("select id, question, status, answer, citations from messages where owner_id = $1 and id = $2", [
    ownerId,
    request.params.id,
  ]);
  if (found.rowCount === 0) return response.status(404).json({ error: "Question not found." });

  response.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
  });

  const message = found.rows[0];
  if (message.status !== "pending") {
    sendEvent(response, "result", message);
    return response.end();
  }

  let result: { status: string; answer: string | null; citations: object[] };
  try {
    result = await answerQuestion(ownerId, message.question, (step, label) => sendEvent(response, "step", { step, label }));
  } catch (error) {
    console.error(`answering message ${message.id} failed`, error);
    result = { status: "failed", answer: "Couldn't answer just now. Try again.", citations: [] };
  }

  await database.query("update messages set status = $3, answer = $4, citations = $5 where owner_id = $1 and id = $2", [
    ownerId,
    message.id,
    result.status,
    result.answer,
    JSON.stringify(result.citations),
  ]);
  sendEvent(response, "result", { id: message.id, ...result });
  response.end();
});
