const VOYAGE_URL = "https://api.voyageai.com/v1/embeddings";
const BATCH_SIZE = 128;

/**
 * Turns texts into 1,024-number vectors with Voyage `voyage-4`, in batches of 128.
 * Retries a batch up to 3 times on rate limits and server errors, waiting longer each time.
 * @param inputType "document" for chunks, "query" for questions (Voyage tunes each side differently)
 * @returns one vector per text, in the same order
 */
export async function embedTexts(texts: string[], inputType: "document" | "query"): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let start = 0; start < texts.length; start += BATCH_SIZE) {
    vectors.push(...(await embedBatch(texts.slice(start, start + BATCH_SIZE), inputType)));
  }
  return vectors;
}

async function embedBatch(input: string[], inputType: "document" | "query", attempt = 1): Promise<number[][]> {
  const response = await fetch(VOYAGE_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.VOYAGE_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ input, model: "voyage-4", input_type: inputType, output_dimension: 1024 }),
  });

  if ((response.status === 429 || response.status >= 500) && attempt < 4) {
    await new Promise((resolve) => setTimeout(resolve, 2000 * 2 ** attempt));
    return embedBatch(input, inputType, attempt + 1);
  }
  if (!response.ok) throw new Error(`Voyage embeddings failed (${response.status}): ${await response.text()}`);

  const body = (await response.json()) as { data: { index: number; embedding: number[] }[] };
  return body.data.sort((a, b) => a.index - b.index).map((item) => item.embedding);
}
