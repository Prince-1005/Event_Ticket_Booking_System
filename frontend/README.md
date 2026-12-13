# TICKET//00 — Brutalist Event Ticket Booking SPA

Production React + TypeScript + Tailwind CSS + Framer Motion frontend for the Event Ticket Booking System (`SPEC.md`).

## Stack

- **React 19 + TypeScript + Vite**
- **Tailwind CSS** with centralized brutalist design tokens (`src/design-system/tokens.ts`, `src/styles/tokens.css`)
- **Framer Motion** (`MotionConfig reducedMotion="user"`)
- **Vitest + React Testing Library** (`src/test/App.test.tsx`)

## Running Locally

```bash
cd frontend
npm install
npm run dev
```

Vite proxies `/api/*` and `/health` to `http://127.0.0.1:8000` (FastAPI backend). To preview without running FastAPI, toggle **DEMO / LIVE API** in the header or use the autofill sandbox buttons on `/login`.

## Environment Variables (Cloudflare Pages)

Set `VITE_API_BASE_URL` to your deployed Render FastAPI origin (e.g. `https://event-ticket-api.onrender.com`). SPA routing fallback is configured in `public/_redirects`.

## Scripts

- `npm run typecheck` — strict TypeScript check
- `npm run test` — run Vitest UI & workflow tests
- `npm run build` — compile and bundle into `dist/`
