import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyAnswer } from "./answering";

const passage = {
  chunk_id: "1",
  content: "| Grade | Monthly allowance (INR) |\n| --- | --- |\n| G4-G6 | 3,500 |",
  page_number: 2,
  heading_path: "Allowance",
  document_id: "doc-1",
  document_name: "Remote Work Policy.pdf",
  version_number: 1,
  similarity: 0.6,
};

test("a quote found in its passage survives; a made-up one is dropped with its key", () => {
  const result = verifyAnswer(
    {
      found: true,
      answer: "Grades G4-G6 get INR 3,500 a month [A], paid quarterly [B].",
      citations: [
        { key: "A", passage: 1, quote: "G4-G6 3,500" },
        { key: "B", passage: 1, quote: "Paid every quarter." },
      ],
    },
    [passage]
  );
  assert.equal(result.status, "answered");
  assert.equal(result.answer, "Grades G4-G6 get INR 3,500 a month [A], paid quarterly.");
  assert.deepEqual(
    result.citations.map((citation) => [citation.key, citation.page, citation.documentId]),
    [["A", 2, "doc-1"]]
  );
});

test("an answer with no verifiable quote becomes not found", () => {
  const result = verifyAnswer(
    { found: true, answer: "Everyone gets 9,000 [A].", citations: [{ key: "A", passage: 1, quote: "9,000 for all" }] },
    [passage]
  );
  assert.equal(result.status, "not_found");
});
