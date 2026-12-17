# CodeScope frontend (Phase 5)

Vite + React + TypeScript + Tailwind. Talks to the FastAPI backend (Phases 1-4).

```bat
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 (http://127.0.0.1:5173 works too).

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 5173 (the backend only allows this port) |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build on port 5173 |
| `npm run typecheck` | Type-check the project |

The backend address is `http://127.0.0.1:8000`. To change it, copy `.env.example` to `.env.local`
and edit `VITE_API_BASE_URL`.

## Keyboard shortcuts

| Keys | Action |
|---|---|
| `Ctrl + Enter` | Run & Trace (works inside the editor too) |
| `Left` / `Right` arrow | Previous / next step (when the cursor is not in a text box) |
