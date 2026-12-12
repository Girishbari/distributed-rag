"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { apiRequest, ApiError, type LibraryDocument, type Message } from "./api-client";
import { Crosshair } from "./crosshair";
import { Entry, type ProgressStep } from "./entry";
import { Library } from "./library";

const PROCESSING_POLL_MS = 3000;

export default function WorkspacePage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);
  const [documents, setDocuments] = useState<LibraryDocument[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [arrivedMessageId, setArrivedMessageId] = useState<string | null>(null);
  const [composerError, setComposerError] = useState("");
  const entriesEndRef = useRef<HTMLDivElement>(null);

  const handleApiError = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) router.replace("/signin");
    },
    [router]
  );

  const loadDocuments = useCallback(() => {
    apiRequest<LibraryDocument[]>("/documents").then(setDocuments).catch(handleApiError);
  }, [handleApiError]);

  useEffect(() => {
    apiRequest<{ email: string }>("/auth/me")
      .then((user) => {
        setEmail(user.email);
        loadDocuments();
        apiRequest<Message[]>("/messages").then(setMessages).catch(handleApiError);
      })
      .catch(handleApiError);
  }, [loadDocuments, handleApiError]);

  const isAnyProcessing = documents.some((document) => document.versions[0]?.status === "processing");
  useEffect(() => {
    if (!isAnyProcessing) return;
    const timer = setInterval(loadDocuments, PROCESSING_POLL_MS);
    return () => clearInterval(timer);
  }, [isAnyProcessing, loadDocuments]);

  useEffect(() => {
    entriesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, steps.length]);

  function listenForResult(messageId: string) {
    const events = new EventSource(`/api/messages/${messageId}/events`);
    events.addEventListener("step", (event) => {
      setSteps((current) => [...current, JSON.parse(event.data)]);
    });
    events.addEventListener("result", (event) => {
      const result = JSON.parse(event.data);
      setMessages((current) => current.map((message) => (message.id === messageId ? { ...message, ...result } : message)));
      setSteps([]);
      setArrivedMessageId(messageId);
      events.close();
    });
  }

  async function askQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const question = String(new FormData(form).get("question") ?? "").trim();
    if (!question) return setComposerError("Type a question first.");

    setComposerError("");
    try {
      const { messageId } = await apiRequest<{ messageId: string }>("/messages", {
        method: "POST",
        body: JSON.stringify({ question }),
      });
      form.reset();
      setMessages((current) => [...current, { id: messageId, question, status: "pending", answer: null, citations: [] }]);
      listenForResult(messageId);
    } catch (error) {
      handleApiError(error);
      setComposerError(error instanceof ApiError ? error.message : "Could not send the question. Try again.");
    }
  }

  async function signOut() {
    await apiRequest("/auth/signout", { method: "POST" }).catch(() => undefined);
    router.replace("/signin");
  }

  const isAsking = messages.some((message) => message.status === "pending");

  return (
    <div className="workspace">
      <header className="masthead">
        <h1 className="masthead-title">
          <Crosshair />
          distributed-rag
        </h1>
        <div className="masthead-account apparatus">
          {email && <span className="muted">{email}</span>}
          <button className="text-button apparatus" type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>

      <Library documents={documents} onChanged={loadDocuments} />

      <main className="reading">
        <section className="entries" aria-label="Questions and answers">
          {messages.length === 0 ? (
            <div className="first-run">
              <h2>Ask your documents, and see where each answer came from.</h2>
              <ol>
                <li>
                  <span className="rubric">i</span>Add a PDF. It is read page by page, tables and charts included.
                </li>
                <li>
                  <span className="rubric">ii</span>Ask a question in plain words.
                </li>
                <li>
                  <span className="rubric">iii</span>Every answer cites the document, version, page and exact words, or
                  says it was not found.
                </li>
              </ol>
            </div>
          ) : (
            messages.map((message) => (
              <Entry
                key={message.id}
                message={message}
                steps={message.status === "pending" ? steps : undefined}
                hasJustArrived={message.id === arrivedMessageId}
              />
            ))
          )}
          <div ref={entriesEndRef} />
        </section>

        <div className="composer">
          <form onSubmit={askQuestion}>
            <label className="sr-only" htmlFor="question">
              Your question
            </label>
            <input
              id="question"
              className="ruled-input"
              name="question"
              placeholder="Ask about your documents"
              autoComplete="off"
              maxLength={1000}
              onChange={() => setComposerError("")}
            />
            <button className="ruled-button primary apparatus" type="submit" disabled={isAsking}>
              Ask
            </button>
          </form>
          {composerError && (
            <p className="margin-note composer-error" role="alert">
              {composerError}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
