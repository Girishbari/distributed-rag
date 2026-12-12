import assert from "node:assert/strict";
import { test } from "node:test";
import { chunkPages, MAX_CHUNK_CHARACTERS } from "./chunking";

test("headings start chunks and carry their path across pages", () => {
  const chunks = chunkPages([
    { pageNumber: 1, markdown: "# Leave Policy\n\nIntro text.\n\n## Sick leave\n\nTen days a year." },
    { pageNumber: 2, markdown: "Unused days roll over.\n\n# Travel\n\nBook early." },
  ]);
  assert.deepEqual(
    chunks.map((chunk) => [chunk.pageNumber, chunk.headingPath]),
    [
      [1, "Leave Policy"],
      [1, "Leave Policy > Sick leave"],
      [2, "Leave Policy > Sick leave"],
      [2, "Travel"],
    ]
  );
  assert.equal(chunks[2].content, "Unused days roll over.");
});

test("a large table is split by rows and every part repeats the header", () => {
  const rows = Array.from({ length: 200 }, (_, index) => `| Grade ${index} | ${index * 1000} |`);
  const table = ["| Grade | Allowance |", "| --- | --- |", ...rows].join("\n");
  const chunks = chunkPages([{ pageNumber: 3, markdown: table }]);

  assert.ok(chunks.length > 1);
  for (const chunk of chunks) {
    assert.ok(chunk.content.startsWith("| Grade | Allowance |\n| --- | --- |"));
    assert.ok(chunk.content.length <= MAX_CHUNK_CHARACTERS);
  }
  const allRows = chunks.flatMap((chunk) => chunk.content.split("\n").slice(2));
  assert.deepEqual(allRows, rows);
});

test("a heading directly followed by another heading is not a chunk of its own", () => {
  const chunks = chunkPages([{ pageNumber: 1, markdown: "# Policy\n\n## Eligibility\n\nAfter probation." }]);
  assert.deepEqual(chunks, [{ pageNumber: 1, headingPath: "Policy > Eligibility", content: "## Eligibility\n\nAfter probation." }]);
});
