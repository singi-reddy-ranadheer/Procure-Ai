# ProcureAI — Frontend

The ProcureAI compliance-analysis workspace, built with Vite + React 19 + TypeScript + Tailwind CSS v4.

## Stack

- **Vite 6** + **React 19** + **TypeScript** (ESM)
- **Tailwind CSS v4** via `@tailwindcss/vite`
- **React Router** for the application shell and nested routes
- **TanStack Table** for the compliance matrix
- **React Flow** (`@xyflow/react`) for the entity forensics graph

## Routes

| Route | Module |
| --- | --- |
| `/` | Redirects to `/tenders` |
| `/tenders` | Compliance Matrix — requirement × bidder evaluation grid |
| `/investigate/:tenderId/:reqId/:bidderId` | Investigation workspace — logic trace + document viewer |
| `/forensics` | Entity forensics — React Flow graph, details + evidence viewer |

Other sidebar entries were removed rather than left as placeholders: every navigation item leads to a working module. The real intake path is available at `/processing`: it creates a FastAPI tender, navigates to an investigation workspace, uploads a PDF, polls the processing job, and renders the returned evidence and evaluation. API payloads are adapted in `src/lib/api.ts` and `src/lib/evidence.ts`.

## Development

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint       # tsc --noEmit
npm run build      # production build → dist/
npm run preview    # serve the production build
```

The root of the repository provides a FastAPI backend (`backend/app/main.py`, runs on port 8000). During development, `/api` and `/health` are proxied to `http://localhost:8000` by `vite.config.ts`. See `backend/` and the archived Next.js reference in `frontend/_legacy-nextjs/` for the upload → process → evidence contract used by the real intake path.

The backend uses PostgreSQL at runtime through `PostgresRepository`; startup initializes `backend/app/db_schema.sql` idempotently. Set `APP_ENV=test` only for the isolated in-memory API test double. The document viewer currently shows a source-preview shell and normalized bbox overlay; it does not yet render the uploaded binary with PDF.js.

## Env

Copy `.env.example` to `.env.local` if you need to override the API base URL (`VITE_API_BASE_URL`). Empty means "use the Vite dev proxy".
