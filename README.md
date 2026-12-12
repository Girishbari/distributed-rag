# distributed-rag

Chat with your documents. Upload PDFs, ask questions, and get answers in which every claim cites a document, version, page and exact quote. If the answer isn't in your documents, it says "Not found".

- **apps/web**: Next.js frontend (port 3000)
- **apps/api**: Express API (port 4000) plus a background worker
- **Postgres + pgvector**: data, chunks, embeddings and the job queue (pg-boss)
- **S3-compatible storage**: PDFs and per-page Markdown (RustFS locally)

# System-design with tradeoff
- https://gist.github.com/Girishbari/f8337b81290286ae1224a60b37dea306 

# Short demo
- https://youtu.be/Y6U0UCYGngI

## Environment

Copy the example file and fill in the keys:

```bash
cp .env.example .env
```

| Variable | Required | Notes |
|---|---|---|
| `VOYAGE_API_KEY` | yes | Embeddings (`voyage-4`, 1,024 dims) |
| `GEMINI_API_KEY` | if using Gemini | For `gemini-*` models |
| `ANTHROPIC_API_KEY` | if using Claude | For `claude-*` models |
| `CONVERT_MODEL` | yes | PDF page → Markdown, e.g. `gemini-3.8-flash` or `claude-haiku-5-5` |
| `ANSWER_MODEL` | yes | Answers, e.g. `gemini-flash-latest` or `claude-sonnet-5-5` |
| `DATABASE_URL` | yes | Default: local Docker Postgres |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | yes | Default: local RustFS |
| `RUN_WORKER` | no | `true` runs the worker inside the API process (single-service deploys) |
| `PORT` | no | API port, default `4000` |

The provider is picked from the model name: `gemini-*` uses Gemini, anything else uses Claude.

## Run with Docker

```bash
docker compose up --build        # everything: database, storage, api, worker, web
```

Open http://localhost:3000 and create an account.

```bash
docker compose down              # stop
docker compose down -v           # stop and delete all data
docker compose logs -f worker    # watch document processing
```

## Run for development

```bash
docker compose up -d database storage   # only the infrastructure
pnpm install
pnpm dev:api        # http://localhost:4000
pnpm dev:worker
pnpm dev:web        # http://localhost:3000
```

```bash
pnpm test           # unit tests
pnpm typecheck
```

## Limits

- 20 MB and 50 pages per PDF
- 10 documents per user
