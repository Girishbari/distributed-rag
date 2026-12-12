"use client";

import { Fragment, useLayoutEffect, useRef, useState } from "react";
import type { Citation, Message } from "./api-client";

export type ProgressStep = { step: string; label: string };

type EntryProps = {
  message: Message;
  steps?: ProgressStep[];
  hasJustArrived?: boolean;
};

/**
 * One question and its answer, set as an edition: the answer text on the left, citation keys in the centre rail,
 * and each key's source (document, version, page, exact quote) in the margin.
 */
export function Entry({ message, steps = [], hasJustArrived = false }: EntryProps) {
  const [highlightedKey, setHighlightedKey] = useState<string | null>(null);
  const articleRef = useRef<HTMLElement>(null);
  const layout = useRailLayout(articleRef, message.status === "answered" ? message.citations : []);
  const noteId = (key: string) => `note-${message.id}-${key}`;

  return (
    <article
      ref={articleRef}
      className="entry"
      data-arrived={hasJustArrived}
      aria-busy={message.status === "pending"}
    >
      <h2 className="entry-question">{message.question}</h2>

      {message.status === "pending" && (
        <>
          <ol className="progress-steps apparatus" aria-live="polite">
            {steps.map((step, index) => (
              <li key={step.step} className="progress-step" data-done={index < steps.length - 1}>
                <span className="rail-detent" aria-hidden="true" />
                {step.label}
              </li>
            ))}
            {steps.length === 0 && (
              <li className="progress-step" data-done="false">
                <span className="rail-detent" aria-hidden="true" />
                Sending your question
              </li>
            )}
          </ol>
          <div className="entry-rail" aria-hidden="true" />
          <div className="entry-notes" />
        </>
      )}

      {message.status === "answered" && (
        <>
          <p className="entry-answer">
            <AnswerText
              text={message.answer ?? ""}
              citations={message.citations}
              noteId={noteId}
              highlightedKey={highlightedKey}
              onHighlight={setHighlightedKey}
            />
          </p>
          <div className="entry-rail" data-measured={layout.keyTops !== null}>
            {message.citations.map((citation) => (
              <a
                key={citation.key}
                className="rail-key"
                href={`#${noteId(citation.key)}`}
                aria-label={`Source ${citation.key}`}
                data-highlighted={highlightedKey === citation.key}
                style={layout.keyTops ? { top: layout.keyTops[citation.key] } : undefined}
                onMouseEnter={() => setHighlightedKey(citation.key)}
                onMouseLeave={() => setHighlightedKey(null)}
                onFocus={() => setHighlightedKey(citation.key)}
                onBlur={() => setHighlightedKey(null)}
              >
                {citation.key}
              </a>
            ))}
          </div>
          <div className="entry-notes">
            {message.citations.map((citation) => (
              <SourceNote
                key={citation.key}
                citation={citation}
                id={noteId(citation.key)}
                isHighlighted={highlightedKey === citation.key}
                isFromOlderVersion={Boolean(message.from_older_version)}
              />
            ))}
          </div>
          {layout.connectors.length > 0 && (
            <svg className="entry-bindings" aria-hidden="true">
              {layout.connectors.map((connector) => (
                <path
                  key={connector.key}
                  d={connector.path}
                  pathLength={1}
                  data-highlighted={highlightedKey === connector.key}
                />
              ))}
            </svg>
          )}
        </>
      )}

      {message.status === "not_found" && (
        <>
          <p className="entry-plain">Not found in your documents.</p>
          <div className="entry-rail">
            <span className="rail-detent" data-kind="empty" aria-hidden="true" />
          </div>
          <div className="entry-notes">
            <aside className="source-note">
              <p className="apparatus muted source-reference">No source</p>
              <p className="source-quote">
                No passage matched the question closely enough, so nothing was sent to the model and nothing was
                guessed.
              </p>
            </aside>
          </div>
        </>
      )}

      {message.status === "failed" && (
        <>
          <p className="entry-plain">This question could not be answered.</p>
          <div className="entry-rail">
            <span className="rail-detent" data-kind="empty" aria-hidden="true" />
          </div>
          <div className="entry-notes">
            <aside className="source-note">
              <p className="apparatus rubric source-reference">Failed</p>
              <p className="source-quote">{message.answer ?? "Something went wrong. Ask again."}</p>
            </aside>
          </div>
        </>
      )}

      {message.status === "redacted" && (
        <>
          <p className="entry-plain muted">Source deleted.</p>
          <div className="entry-rail">
            <span className="rail-detent" data-kind="empty" aria-hidden="true" />
          </div>
          <div className="entry-notes">
            <aside className="source-note">
              <p className="source-quote">
                This answer quoted a document you deleted, so its text was removed with it.
              </p>
            </aside>
          </div>
        </>
      )}
    </article>
  );
}

type RailLayout = {
  keyTops: Record<string, number> | null;
  connectors: { key: string; path: string }[];
};

/**
 * Measures where each citation key first appears in the answer text, so its rail key sits on that line,
 * and draws one hairline from each rail key to the top of its margin note.
 * Re-measures whenever the entry changes size. On narrow screens, where notes sit below the answer,
 * only the key positions are used; the CSS hides the connectors.
 */
function useRailLayout(articleRef: React.RefObject<HTMLElement | null>, citations: Citation[]): RailLayout {
  const [layout, setLayout] = useState<RailLayout>({ keyTops: null, connectors: [] });
  const citationKeys = citations.map((citation) => citation.key).join(",");

  useLayoutEffect(() => {
    const article = articleRef.current;
    if (!article || !citationKeys) return;

    function measure() {
      const rail = article!.querySelector(".entry-rail");
      if (!rail) return;
      const articleBox = article!.getBoundingClientRect();
      const railBox = rail.getBoundingClientRect();
      const keyTops: Record<string, number> = {};
      const connectors: RailLayout["connectors"] = [];

      for (const key of citationKeys.split(",")) {
        const marker = article!.querySelector(`sup[data-key="${key}"]`);
        const note = article!.querySelector(`[data-note-key="${key}"]`);
        if (!marker) continue;
        const markerBox = marker.getBoundingClientRect();
        keyTops[key] = markerBox.top - railBox.top;
        if (!note) continue;

        const noteBox = note.getBoundingClientRect();
        const startX = railBox.right - articleBox.left;
        const startY = markerBox.top + markerBox.height / 2 - articleBox.top;
        const endX = noteBox.left - articleBox.left;
        const endY = noteBox.top - articleBox.top;
        const bendX = startX + (endX - startX) / 2;
        connectors.push({ key, path: `M${startX} ${startY}H${bendX}V${endY}H${endX}` });
      }
      setLayout({ keyTops, connectors });
    }

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(article);
    return () => observer.disconnect();
  }, [articleRef, citationKeys]);

  return layout;
}

type AnswerTextProps = {
  text: string;
  citations: Citation[];
  noteId: (key: string) => string;
  highlightedKey: string | null;
  onHighlight: (key: string | null) => void;
};

/**
 * Turns "[A]" markers in the answer into superscript links to the matching margin note.
 * Markers with no matching citation are dropped rather than shown as broken links.
 */
function AnswerText({ text, citations, noteId, highlightedKey, onHighlight }: AnswerTextProps) {
  const knownKeys = new Set(citations.map((citation) => citation.key));
  const parts = text.split(/\[([A-Z])\]/);

  return parts.map((part, index) => {
    const isMarker = index % 2 === 1;
    if (!isMarker) return <Fragment key={index}>{part}</Fragment>;
    if (!knownKeys.has(part)) return null;
    return (
      <sup key={index} data-key={part}>
        <a
          href={`#${noteId(part)}`}
          aria-label={`Source ${part}`}
          data-highlighted={highlightedKey === part}
          onMouseEnter={() => onHighlight(part)}
          onMouseLeave={() => onHighlight(null)}
          onFocus={() => onHighlight(part)}
          onBlur={() => onHighlight(null)}
        >
          {part}
        </a>
      </sup>
    );
  });
}

type SourceNoteProps = {
  citation: Citation;
  id: string;
  isHighlighted: boolean;
  isFromOlderVersion: boolean;
};

function SourceNote({ citation, id, isHighlighted, isFromOlderVersion }: SourceNoteProps) {
  return (
    <aside className="source-note" id={id} data-note-key={citation.key} data-highlighted={isHighlighted}>
      <p className="apparatus source-reference">
        <span className="rubric">{citation.key}</span>
        <span>
          {citation.documentName} · v{citation.versionNumber} · p. {citation.page}
        </span>
      </p>
      <p className="source-quote">“{readableQuote(citation.quote)}”</p>
      {citation.fromFigure && (
        <p className="apparatus source-caveat">From a chart on p. {citation.page}. Check the original.</p>
      )}
      {isFromOlderVersion && <p className="apparatus muted source-caveat">v{citation.versionNumber}, since replaced</p>}
    </aside>
  );
}

/**
 * Shows a quoted table row ("| G7+ | 5,000 |") as its cells ("G7+ · 5,000"); other quotes stay exactly as stored.
 */
function readableQuote(quote: string) {
  if (!quote.trim().startsWith("|")) return quote;
  return quote
    .split("|")
    .map((cell) => cell.trim())
    .filter(Boolean)
    .join(" · ");
}
