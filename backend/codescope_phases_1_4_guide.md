# CodeScope: How to Run and Check Everything (Phases 1–4)

Run every command below from your `backend` folder unless stated otherwise:

```bat
cd C:\Users\tusha\Desktop\CodeScope\backend
```

* **CMD** commands run in the standard Windows Command Prompt.
* **PowerShell** commands run in PowerShell (type `powershell` in CMD to switch, and `exit` to return).

---

## 1. What Each Phase Does

* **Phase 1 — Safe Code Check & Step-by-Step Trace**
  * Checks code safety (AST validation) and records every execution step.
  * **Endpoint:** `POST /api/v1/execute`
* **Phase 2 — SQLite Run History (`codescope.db`)**
  * Saves every execution session automatically so you can replay or inspect it later.
  * **Endpoints:** `GET /api/v1/sessions` and `GET /api/v1/sessions/{id}`
* **Phase 3 — Hardened Docker Sandbox (Optional)**
  * Runs untrusted code inside a locked-down, disposable Docker container when `SANDBOX_ENABLED=true`.
  * **Endpoint:** `POST /api/v1/execute`
* **Phase 4 — Local AI Step & Error Explainer**
  * Uses a local Ollama LLM to explain a specific step, diagnose an error, or summarize an entire run, and caches answers in SQLite.
  * **Endpoints:** `POST /api/v1/sessions/{id}/explain` and `GET /api/v1/sessions/{id}/explanations`
* **Server Health Check**
  * **Endpoint:** `GET /health` (returns `{"status":"ok"}` when the API is running).

---

## 2. One-Time Setup (CMD)

1. **Activate the Python virtual environment** (you should see `(venv)` appear in your prompt):
   ```bat
   venv\Scripts\activate
   ```
2. **Install all required backend packages:**
   ```bat
   pip install fastapi "uvicorn[standard]" pydantic-settings "sqlalchemy>=2.0" "httpx>=0.27"
   ```

---

## 3. Start and Stop the Server (CMD)

* **Start the API server** (auto-reloads whenever you save a Python file):
  ```bat
  uvicorn app.main:app --reload
  ```
* **Stop the server:** Press `Ctrl + C` in the terminal.

### Useful Browser URLs
* **Interactive API Docs (Swagger UI):** http://127.0.0.1:8000/docs — test every endpoint with the **Try it out** button.
* **Server Health Check:** http://127.0.0.1:8000/health — confirms the server is alive (`{"status":"ok"}`).
* **Saved Runs List:** http://127.0.0.1:8000/api/v1/sessions — shows all stored execution sessions.

---

## 4. Automated Test Suites (Fastest Way to Verify Everything)

Run both scripts in CMD from the `backend` folder. Each script starts its own temporary server and throwaway test database, so it will **not** affect your normal server or `codescope.db`.

### Run the Phase 1–3 Sandbox & Trace Suite
* **Needs:** Docker Desktop running.
* **Checks:** AST validation, step tracing, SQLite persistence, and Docker sandbox isolation.
```bat
powershell -ExecutionPolicy Bypass -File .\scripts\test_sandbox.ps1
```
* **Expected result:** Ends with `ALL CHECKS PASSED - the sandbox is working.`

### Run the Phase 4 AI Explainer Suite
* **Needs:** Nothing extra (includes a built-in mock AI server).
* **Checks:** Step explanations, error diagnosis, whole-run summaries, SQLite caching, prompt-injection safety, and backward compatibility.
```bat
powershell -ExecutionPolicy Bypass -File .\scripts\test_explainer.ps1
```
* **Expected result:** Ends with `Passed: 64   Failed: 0` and `ALL CHECKS PASSED`.

### Handy Test Flags
* **Skip Docker image rebuild for faster runs:**
  ```bat
  powershell -ExecutionPolicy Bypass -File .\scripts\test_sandbox.ps1 -SkipBuild
  ```
* **Use a different port if the default test port is busy:** Add `-Port 9000` to either test command.

> **Tip:** Always run **both** test scripts before committing changes to Git.

---

## 5. Docker Sandbox Commands (Phase 3)

### Check & Build the Sandbox Image
* **Check if Docker is running** (must show both `Client` and `Server` versions):
  ```bat
  docker version
  ```
* **Build or rebuild the sandbox image** (re-run this whenever you edit `config.py`, `execution.py`, `ast_sanitizer.py`, `state_tracer.py`, or `runner.py`):
  ```bat
  docker build -f Dockerfile.sandbox -t codescope-sandbox:latest .
  ```
* **Confirm the image exists:**
  ```bat
  docker images codescope-sandbox
  ```
* **Verify no leftover containers are stuck running** (should print nothing):
  ```bat
  docker ps -a --filter "name=codescope-"
  ```

### Toggle Docker Sandbox Mode (Applies to Current Terminal Only)
* **In CMD:**
  * Turn **ON**: `set SANDBOX_ENABLED=true`
  * Turn **OFF**: `set SANDBOX_ENABLED=`
* **In PowerShell:**
  * Turn **ON**: `$env:SANDBOX_ENABLED = "true"`
  * Turn **OFF**: `Remove-Item Env:SANDBOX_ENABLED`

After toggling, start the server normally with `uvicorn app.main:app --reload`.

### Quick Image Smoke Test (PowerShell)
Runs the container directly without the API and should output one JSON line containing `"final_output": "2\n"`:
```powershell
'{"code":"print(1+1)","stdin_inputs":[],"max_steps":500}' | docker run --rm -i --network none codescope-sandbox:latest
```

---

## 6. Quick Manual Check of All Endpoints (PowerShell)

Start the server first (Section 3), then run these commands in a second PowerShell window:

```powershell
# 1) Check that the server is alive
Invoke-RestMethod http://127.0.0.1:8000/health

# 2) Execute code (Phase 1) and save the run to SQLite (Phase 2)
$code = "arr = [5, 2, 4, 1]`nprint(sorted(arr))`n"
$run = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/v1/execute -ContentType "application/json" -Body (@{ code = $code; stdin_inputs = @() } | ConvertTo-Json)
$run.success          # True
$run.final_output     # [1, 2, 4, 5]
$run.steps.Count      # Total recorded steps
$run.session_id       # Saved run ID

# 3) Fetch saved history (Phase 2)
Invoke-RestMethod http://127.0.0.1:8000/api/v1/sessions
Invoke-RestMethod "http://127.0.0.1:8000/api/v1/sessions/$($run.session_id)"

# 4) Ask the AI to explain (Phase 4 — requires Ollama running, see Section 7)
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/v1/sessions/$($run.session_id)/explain" -ContentType "application/json" -Body '{"step_number": 3}'
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/v1/sessions/$($run.session_id)/explain" -ContentType "application/json" -Body '{}'

# 5) List all saved explanations for this session
Invoke-RestMethod "http://127.0.0.1:8000/api/v1/sessions/$($run.session_id)/explanations"
```

### What Each `/explain` Request Body Does
* `{"step_number": 3}` — Explains what happened on step 3 and how local variables changed.
* `{}` — Explains the whole run (gives an algorithm summary if it succeeded, or an error diagnosis if it crashed).
* `{"step_number": 3, "force_refresh": true}` — Ignores the cached answer and asks the AI to regenerate it.
* Repeating the exact same request returns `"cached": true` immediately from SQLite.

---

## 7. Using a Real Local AI Model with Ollama (Phase 4)

* **Download the default coding model once (~4 GB):**
  ```bat
  ollama pull qwen2.5-coder:7b
  ```
* **Check installed models:**
  ```bat
  ollama list
  ```
* **Verify Ollama is running locally** (returns JSON list of models):
  ```bat
  curl http://127.0.0.1:11434/api/tags
  ```
* **Optional environment tweaks (run in CMD before starting `uvicorn`):**
  * Give a slower laptop more response time: `set LLM_TIMEOUT_SECONDS=90`
  * Switch to a smaller, faster model (pull it first): `set LLM_MODEL=qwen2.5-coder:3b`
  * Turn off AI explanations completely (returns `503` on `/explain` while everything else keeps working): `set EXPLAINER_ENABLED=false`

> **Note:** The very first AI request after starting Ollama takes a few extra seconds while the model loads into memory.

---

## 8. Troubleshooting Guide

* **`failed to connect to the docker API ... dockerDesktopLinuxEngine`**
  * **Cause:** Docker Desktop is closed or still starting up.
  * **Fix:** Open Docker Desktop, wait until the status says **Engine running**, and retry.
* **`[FAIL] All Phase 4 source files are present`**
  * **Cause:** One or more Phase 4 files are missing or in the wrong directory.
  * **Fix:** Confirm all expected files listed at the end of this section exist under `backend\`.
* **`Port 8766 is already in use` (or `8765`)**
  * **Cause:** A leftover test server process is still occupying the port.
  * **Fix:** Run `netstat -ano | findstr :8766`, then kill that PID with `taskkill /PID <number> /F`.
* **`503` from `/explain` with `"Could not connect"`**
  * **Cause:** Ollama is not running.
  * **Fix:** Start Ollama and verify with `curl http://127.0.0.1:11434/api/tags`.
* **`503` from `/explain` with `"did not answer within"`**
  * **Cause:** The local model took longer than the timeout window.
  * **Fix:** Set `set LLM_TIMEOUT_SECONDS=90` before starting `uvicorn`, or switch to `qwen2.5-coder:3b`.
* **`503` from `/explain` with `"disabled"`**
  * **Cause:** `EXPLAINER_ENABLED` was set to `false`.
  * **Fix:** Run `set EXPLAINER_ENABLED=true` and restart the server.
* **`502` from `/explain`**
  * **Cause:** Ollama returned an error (most commonly because the model hasn't been pulled yet).
  * **Fix:** Read the error detail and run `ollama pull qwen2.5-coder:7b`.
* **`SandboxUnavailable` in an execution result**
  * **Cause:** `SANDBOX_ENABLED=true`, but Docker is not running.
  * **Fix:** Start Docker Desktop, or turn sandbox mode off (Section 5).
* **`SandboxImageMissing` in an execution result**
  * **Cause:** The `codescope-sandbox:latest` image hasn't been built yet.
  * **Fix:** Run `docker build -f Dockerfile.sandbox -t codescope-sandbox:latest .`.
* **`ModuleNotFoundError`**
  * **Cause:** Virtual environment isn't active or a package wasn't installed.
  * **Fix:** Run `venv\Scripts\activate` and re-run the `pip install` command from Section 2.

### Required Phase 4 Files (All Inside `backend\`)
```text
app\core\config.py
app\models\explanation.py
app\models\__init__.py
app\schemas\explanation.py
app\services\explainer_service.py
app\services\session_service.py
app\api\v1\explain.py
app\api\v1\__init__.py
scripts\test_explainer.ps1
```

### Quick File Content Sanity Checks (CMD)
* `findstr /C:"class ExecutionExplanation" app\models\explanation.py` — should print 1 matching line.
* `findstr /C:"class ExplainRequest" app\schemas\explanation.py` — should print 1 matching line.
* `findstr /C:"def generate_explanation" app\services\explainer_service.py` — should print 1 matching line.

---

## 9. Reset Database & Push to GitHub

* **Reset local SQLite history** (recreated automatically on the next server start):
  ```bat
  del codescope.db
  ```
* **Commit and push updates to GitHub** (run from `C:\Users\tusha\Desktop\CodeScope`):
  ```bat
  git status
  git add .
  git commit -m "docs(phase4): clean up phase4.md guide"
  git push origin main
  ```

---

## Daily Routine in Four Lines

```bat
cd C:\Users\tusha\Desktop\CodeScope\backend
venv\Scripts\activate
uvicorn app.main:app --reload
REM Open http://127.0.0.1:8000/docs in your browser
```

Before pushing any changes, run both test scripts from Section 4 and make sure both finish with `ALL CHECKS PASSED`.