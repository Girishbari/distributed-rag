# Frontend shape brief

Chosen world: **Centre-Rail Reference Edition** (reference images: `.impeccable/mocks/reference-hero.png`, `reference-board.png`). Build is code-led: no image generation here.

## 1. Job and audience
A take-home reviewer, playing an employee who asks questions about company PDFs written by others. Mode: **Operate**. They click through fast and must see, without hunting, that answers are sourced, that processing is honest, and that "not found" is a real answer.

## 2. Outcome and proof
- Primary task: ask a question, get an answer whose every claim carries a key that resolves to document, version, page and the exact quote.
- Proof on screen: the quote set verbatim in the margin, bracketed back to the line it supports. "Not found" set as plainly as an answer.

## 3. Selected direction
- **World:** an edition with apparatus. Bone paper, iron-black ink, one vermilion rubric used only for citation keys, actions and failure marks. Every rule a 1px hairline; no radius anywhere; small crosshair and detent marks at corners.
- **Type:** a sturdy text serif for answers and headings, small caps for apparatus (labels, statuses, page refs), tabular figures for counts.
- **Thesis:** the answer is a set text, its sources the apparatus. It refuses the chat-bubble layout every RAG demo ships.
- **Signature interaction:** when an answer arrives, the keys appear in the centre rail and a hairline bracket is drawn from each key to its margin note. Hover or focus on a key highlights both ends.

## 4. Scope and boundaries
- Full flow on the real API: auth, library, ask, answer.
- One workspace screen, plus one sign-in / sign-up page.
- Anti-goals: chat bubbles, avatars, gradients, rounded cards, cream-and-serif costume without the rail and margin system, any invented claim or metric.

## 5. States and ranges
- **Library:** 0 to 10 documents; names up to about 60 characters; versions v1 to v9.
  - `processing`: page progress shown as a rule whose length is pages done, with "pp. 12 / 50"
  - `ready`: plain
  - `failed`: struck through in vermilion, with the reason
  - `deleting`: dimmed, then gone
- **Answer progress:** SSE steps set as apparatus lines that are ruled off as each completes ("Searching your documents", "Reading 5 passages", "Checking sources").
- **Answers:** 1 to 5 citations; quotes up to about 300 characters.
  - Chart citations are marked "from a chart on p. N — check the original".
  - Answers from an older version are noted "v1, since replaced".
  - Redacted answers show the question with "Source deleted".
- **Not found:** "Not found in your documents." The rail shows an empty struck detent; the margin explains that no passage matched closely enough and nothing was sent to the model.
- **First run:** empty library with the upload action; the centre shows three ruled lines on how it works.
- **Errors:** upload too large or over limit (413 / 429) as an inline margin note in vermilion; session expired returns to sign-in.

## 6. Interaction and layout
- **Wide (≥ 1100px):**
  - left margin: library as a keyed list (01, 02 …) with upload, new version and delete
  - centre: question history and the current entry in a short measure, composer pinned at the foot as a ruled input
  - centre rail: citation keys A, B, C aligned to their lines
  - right margin: the apparatus (source notes)
- **Narrow:** the apparatus moves in-flow under each answer, the rail goes outboard, and the library becomes a top drawer.
- **Feedback:** every action answers within 1 s: a ruled-off step, a status mark, or a margin note. Upload shows the file joining the library as `processing` immediately.
- **Motion:** one damped axis, no overshoot; brackets draw in, steps rule off. `prefers-reduced-motion` gets instant states.

## 7. Constraints and open decisions
- Next.js 16 App Router, Tailwind 4, light TypeScript, meaningful names, no inline comments, no UI kit. SSE via `EventSource` on `/api/messages/:id/events`; all calls same-origin through `/api/*`.
- Accessibility: keys are real links to their notes; status is never colour-only (marks carry text); focus states drawn as brackets.
- Open:
  - **display name** in the UI (repo is `distributed-rag`)
  - **the serif face** (must be freely licensed, not on the overused list)
  - **brackets:** CSS borders plus one SVG layer for key-to-note brackets (recommended), or a full canvas ruling engine
