const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";

type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };
type GeminiResponse = {
  candidates?: { finishReason?: string; content?: { parts?: { text?: string }[] } }[];
  promptFeedback?: { blockReason?: string };
};

/**
 * Sends one request to the Gemini API and returns its text.
 * Retries up to 3 times on rate limits and server errors, waiting longer each time.
 * @param model e.g. "gemini-flash-latest"
 * @param instructions the system instruction
 * @param parts the user turn: text and inline files (base64)
 * @param generationConfig extra settings, e.g. `{ responseMimeType: "application/json", responseJsonSchema }` for JSON replies
 * @returns the reply text and why the model stopped ("STOP", "MAX_TOKENS", "SAFETY", ...)
 */
export async function generateText(
  model: string,
  instructions: string,
  parts: GeminiPart[],
  generationConfig: object = {},
  attempt = 1
): Promise<{ text: string; finishReason: string }> {
  const response = await fetch(`${GEMINI_URL}/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": process.env.GEMINI_API_KEY ?? "", "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: instructions }] },
      contents: [{ role: "user", parts }],
      generationConfig: { maxOutputTokens: 16000, ...generationConfig },
    }),
  });

  if ((response.status === 429 || response.status >= 500) && attempt < 4) {
    await new Promise((resolve) => setTimeout(resolve, 2000 * 2 ** attempt));
    return generateText(model, instructions, parts, generationConfig, attempt + 1);
  }
  if (!response.ok) throw new Error(`Gemini request failed (${response.status}): ${await response.text()}`);

  const body = (await response.json()) as GeminiResponse;
  const candidate = body.candidates?.[0];
  return {
    text: (candidate?.content?.parts ?? []).map((part) => part.text ?? "").join(""),
    finishReason: candidate?.finishReason ?? body.promptFeedback?.blockReason ?? "BLOCKED",
  };
}
