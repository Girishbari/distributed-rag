export type PageMarkdown = { pageNumber: number; markdown: string };
export type Chunk = { pageNumber: number; headingPath: string; content: string };

export const MAX_CHUNK_CHARACTERS = 1500;

/**
 * Splits converted pages into chunks small enough to search and quote.
 * - A chunk never crosses a page, so every citation points at one exact page.
 * - Each heading starts a new chunk, and the chunk keeps the path of headings above it
 *   (e.g. "Leave Policy > Sick leave"), carried across pages. A heading with no text under it is not a chunk of its own.
 * - Paragraphs stay whole when they fit; a table too big for one chunk is split by rows,
 *   and every part repeats the table's header so its rows still make sense alone.
 * @param pages the Markdown of each page, in page order
 * @returns chunks in reading order
 */
export function chunkPages(pages: PageMarkdown[]): Chunk[] {
  const chunks: Chunk[] = [];
  const headings: string[] = [];

  for (const page of pages) {
    let current: string[] = [];
    let currentPath = headings.join(" > ");
    const flush = () => {
      const content = current.join("\n\n").trim();
      const onlyHeadings = current.every((block) => /^#{1,6}\s/.test(block));
      if (content && !onlyHeadings) chunks.push({ pageNumber: page.pageNumber, headingPath: currentPath, content });
      current = [];
    };

    for (const block of page.markdown.split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean)) {
      const heading = block.match(/^(#{1,6})\s+(.+)$/);
      if (heading && !block.includes("\n")) {
        flush();
        headings.length = Math.min(headings.length, heading[1].length - 1);
        headings.push(heading[2].trim());
        currentPath = headings.join(" > ");
        current.push(block);
        continue;
      }

      for (const piece of splitLongBlock(block)) {
        if (current.join("\n\n").length + piece.length > MAX_CHUNK_CHARACTERS) flush();
        current.push(piece);
      }
    }
    flush();
  }
  return chunks;
}

function splitLongBlock(block: string): string[] {
  if (block.length <= MAX_CHUNK_CHARACTERS) return [block];

  const lines = block.split("\n");
  const isTable = lines.every((line) => line.trim().startsWith("|"));
  const header = isTable ? lines.slice(0, 2) : [];
  const rows = isTable ? lines.slice(2) : block.split(/(?<=[.!?])\s+/);
  const joiner = isTable ? "\n" : " ";

  const pieces: string[] = [];
  let piece: string[] = [];
  for (const row of rows) {
    if ([...header, ...piece, row].join(joiner).length > MAX_CHUNK_CHARACTERS && piece.length) {
      pieces.push([...header, ...piece].join(joiner));
      piece = [];
    }
    piece.push(row);
  }
  if (piece.length) pieces.push([...header, ...piece].join(joiner));
  return pieces;
}
