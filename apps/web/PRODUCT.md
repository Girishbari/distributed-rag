# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: a take-home reviewer at a startup, clicking through quickly to judge whether the app can be trusted.
They play the end user: an employee asking questions about company documents (policies, handbooks, long
PDFs full of tables) that other people wrote. They need to see processing progress, sources and failure
handling without hunting for them.

## Product Purpose
Sign up, upload PDFs (and newer versions of them), and ask questions in plain language. Every answer is
grounded in the user's own documents, shows its source (document, version, page, exact quote), and says
"not found" instead of guessing. Success: a reviewer believes the answers because they can check them.

## Positioning
A wrong answer is worse than none. The app verifies each quote against the stored passage before showing an
answer, answers only from the latest version of a document, and deletes everything when a document is deleted.

## Operating Context
- Documents are PDFs up to 20 MB and 50 pages; processing takes about 1 to 2 minutes and reports
  processing, ready or failed per version.
- Questions show progress messages ("Searching your documents…", "Checking sources…") over SSE, then one
  verified answer with citations, or "not found".
- Answers to older versions stay in history, labelled as from an older version. Answers citing a deleted
  document are redacted. Citations from charts are labelled "from a chart on page N, check the original".
- Limits: 20 MB / 50 pages per file, 10 documents per user, 100 questions per day (proposed, not final).

## Capabilities and Constraints
- Next.js (App Router) + Tailwind in a pnpm monorepo; API is Express behind a Next rewrite at `/api/*`,
  session in an httpOnly cookie.
- Endpoints: `POST /auth/signup|signin|signout`, `GET /auth/me`, `GET|POST /documents`,
  `GET|DELETE /documents/:id`, `POST /documents/:id/versions`, `POST /messages`,
  `GET /messages/:id/events` (SSE), `GET /messages`.
- No chat threads or follow-up context in v1; one flat history of questions and answers.
- Code style: light TypeScript, meaningful names, no inline comments.

## Evidence on Hand
No real company documents, logos or testimonials. Sample PDFs for the demo are still to be chosen.
Do not invent customers, metrics or brand assets.

## Product Principles
- Show the source, always: an answer without a checkable citation is not an answer.
- Say "not found" plainly; never pad it with a guess.
- Make background work visible: upload and answering are slow, so progress must be honest and constant.
- Deletion means gone, and the UI should say so.
