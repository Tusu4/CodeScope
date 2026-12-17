# CodeScope: Phase 5 Frontend Setup & Run Guide

Run commands below from your project root folder unless stated otherwise:

```bat
cd C:\Users\tusha\Desktop\CodeScope
```

---

## 1. Prerequisites & Downloads

- **Python 3.10+** (already set up inside `backend\venv`)
- **Node.js 18 or newer** (required for Vite and React)
  - Check your version: `node --version`
  - If missing, install the LTS release from **https://nodejs.org**
- **Docker Desktop (Optional — Phase 3 sandbox)**
  - Only needed if `SANDBOX_ENABLED=true`.
- **Ollama (Optional — Phase 4 local AI explainer)**
  - Download from **https://ollama.com/download/windows**
  - Pull a lightweight model once: `ollama pull qwen2.5-coder:3b` (or `qwen2.5-coder:7b`)
  - Playback and visualizers continue working even if Ollama is not installed or stopped.

---

## 2. One-Time Backend CORS Check

In `backend\app\core\config.py`, make sure both frontend origins are allowed:

```python
BACKEND_CORS_ORIGINS: list[str] = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
```

Restart the backend server if you change this line.

---

## 3. One-Time Frontend Setup (CMD)

```bat
cd C:\Users\tusha\Desktop\CodeScope\frontend
npm install
```

- `npm install` creates `node_modules\` and `package-lock.json`.
- Do **not** commit `node_modules\` to Git (make sure it is in `.gitignore`).

---

## 4. Clean Up `frontend_old` (optonal)

You do **not** need both `frontend\` and `frontend_old\`. Once the new Phase 5 `frontend\` runs properly, delete `frontend_old\` so the repository stays clean:

```bat
cd C:\Users\tusha\Desktop\CodeScope
rmdir /s /q frontend_old
```

---

## 5. Start CodeScope (Backend + Frontend)

### Option A: One-Click Launcher (Recommended)
From the project root folder:

```bat
cd C:\Users\tusha\Desktop\CodeScope
run_dev.bat
```

This opens two terminal windows—one for FastAPI (`http://127.0.0.1:8000`) and one for Vite (`http://localhost:5173`).

### Option B: Start Manually in Two CMD Windows

- **Terminal 1 — Backend:**
  ```bat
  cd C:\Users\tusha\Desktop\CodeScope\backend
  .\venv\Scripts\uvicorn.exe app.main:app --reload
  ```
- **Terminal 2 — Frontend:**
  ```bat
  cd C:\Users\tusha\Desktop\CodeScope\frontend
  npm run dev
  ```

Open **http://localhost:5173** in your browser.

---

## 6. Quick End-to-End Check

1. Confirm the top-right status chip says **Backend online**.
2. **Bubble Sort** runs automatically—use **←**, **→**, or **Play (2x)** to watch cells highlight and `i`/`j` pointer badges move.
3. Switch presets to test different visualizers:
   - **Recursion: Factorial** — call-stack cards growing and unwinding.
   - **Matrix: Row Sums** — 2D grid with active cell highlight.
   - **Binary Search** — `low`, `mid`, and `high` pointer badges.
   - **Intentional Bug Demo** — shows the red `IndexError` banner and **Diagnose Error with AI** button.
4. Click **History** to verify saved runs replay immediately from SQLite.
5. *(Optional)* Start Ollama and click **Explain This Step** or **Full run**; clicking the same step again should show the **Cached** badge.

---

## 7. Quick Troubleshooting

- **Port `5173` already in use:** Close any extra terminal running Vite, or check with `netstat -ano | findstr :5173` and stop it with `taskkill /PID <number> /F`.
- **Backend shows offline or CORS `400 Bad Request` on `OPTIONS`:** Verify `BACKEND_CORS_ORIGINS` includes both `http://localhost:5173` and `http://127.0.0.1:5173`, then restart `uvicorn`.
- **AI Explainer shows offline / `503`:** Start Ollama (`ollama serve`) or install it from **ollama.com/download/windows**. All execution, playback, and visualizers still work without it.
- **`npm` not recognized:** Install Node.js 18+ LTS and open a fresh CMD window.

---

## 8. Push Updates to GitHub (CMD)

```bat
cd C:\Users\tusha\Desktop\CodeScope
git status
git add .
git commit -m "feat(phase5): add interactive frontend visualizer and phase5.md guide"
git push origin main
```