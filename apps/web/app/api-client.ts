export type DocumentVersion = {
  id: string;
  versionNumber: number;
  status: "processing" | "ready" | "failed";
  pageCount: number | null;
  pagesDone: number;
  errorMessage: string | null;
  isActive: boolean;
};

export type LibraryDocument = {
  id: string;
  name: string;
  versions: DocumentVersion[];
};

export type Citation = {
  key: string;
  documentId: string;
  documentName: string;
  versionNumber: number;
  page: number;
  quote: string;
  fromFigure?: boolean;
};

export type Message = {
  id: string;
  question: string;
  status: "pending" | "answered" | "not_found" | "failed" | "redacted";
  answer: string | null;
  citations: Citation[];
  from_older_version?: boolean;
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/**
 * Calls the API through the Next.js /api proxy, so the session cookie is always same-origin.
 * Throws ApiError with the server's message when the response is not ok.
 */
export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const isJsonBody = typeof options.body === "string";
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: isJsonBody ? { "Content-Type": "application/json", ...options.headers } : options.headers,
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, body.error ?? "Something went wrong. Try again.");
  return body as T;
}
