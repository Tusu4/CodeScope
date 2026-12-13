# CodeScope: How to Run and Check Everything (Phases 1-4)

Run every command from the backend folder:

```bat
cd C:\Users\tusha\Desktop\CodeScope\backend
```

Commands marked **CMD** work in the normal Command Prompt. Commands marked **PowerShell** need PowerShell (type `powershell` in CMD to switch, `exit` to come back).

---

## 1. What each phase does

| Phase | What it gives you | Main endpoint |
|---|---|---|
| 1 | Safe code check + step-by-step trace | `POST /api/v1/execute` |
| 2 | Every run is saved in SQLite (`codescope.db`) | `GET /api/v1/sessions`, `GET /api/v1/sessions/{id}` |
| 3 | Code runs inside a locked Docker container (optional) | same `/execute`, with `SANDBOX_ENABLED=true` |
| 4 | AI explains a step, an error, or a whole run | `POST /api/v1/sessions/{id}/explain`, `GET /api/v1/sessions/{id}/explanations` |

Status check for the server itself: `GET /health` (answers `{"status":"ok"}`).

---

## 2. One-time setup (CMD)

| Command | What it does |
|---|---|
| `venv\Scripts\activate` | Turns on the Python environment. You should see `(venv)` in the prompt |
| `pip install fastapi "uvicorn[standard]" pydantic-settings "sqlalchemy>=2.0" "httpx>=0.27"` | Installs all packages the backend needs |

---

## 3. Start and stop the server (CMD)

| Command | What it does |
|---|---|
| `uvicorn app.main:app --reload` | Starts the API at http://127.0.0.1:8000 and restarts it when you save a file |
| `Ctrl + C` | Stops the server |

Open in the browser:

| Address | What you see |
|---|---|
| http://127.0.0.1:8000/docs | Swagger page: every endpoint, with a "Try it out" button |
| http://127.0.0.1:8000/health | `{"status":"ok"}` means the server is alive |
| http://127.0.0.1:8000/api/v1/sessions | List of saved runs |

---

## 4. Automated tests (the fastest way to check everything)

Run each in CMD from the backend folder. Each script starts its own temporary server and test database, so it does **not** touch your normal server or `codescope.db`.

| Command | Checks | Needs |
|---|---|---|
| `powershell -ExecutionPolicy Bypass -File .\scripts\test_sandbox.ps1` | Phases 1, 2 and 3: trace, saved history, Docker sandbox | Docker Desktop running |
| `powershell -ExecutionPolicy Bypass -File .\scripts\test_explainer.ps1` | Phase 4: explanations, cache, errors, plus a check that old endpoints still work | Nothing extra (it uses a fake AI) |

Good result:

- `test_sandbox.ps1` ends with `ALL CHECKS PASSED - the sandbox is working.`
- `test_explainer.ps1` ends with `Passed: 64   Failed: 0` and `ALL CHECKS PASSED`.

Handy options:

| Command | What it does |
|---|---|
| `powershell -ExecutionPolicy Bypass -File .\scripts\test_sandbox.ps1 -SkipBuild` | Same test, but reuses the existing Docker image (faster) |
| add `-Port 9000` to either script | Uses another port if the default is busy |

Run **both** scripts before every commit.

---

## 5. Docker commands (Phase 3)

| Command | What it does |
|---|---|
| `docker version` | Shows Client and Server. If there is no Server part, Docker Desktop is not running yet |
| `docker build -f Dockerfile.sandbox -t codescope-sandbox:latest .` | Builds the sandbox image. **Run again after editing** `config.py`, `execution.py`, `ast_sanitizer.py`, `state_tracer.py` or `runner.py` |
| `docker images codescope-sandbox` | Confirms the image exists |
| `docker ps -a --filter "name=codescope-"` | Shows leftover sandbox containers. It should list none |

Turn the sandbox on or off before starting the server:

| Shell | Turn ON | Turn OFF |
|---|---|---|
| CMD | `set SANDBOX_ENABLED=true` | `set SANDBOX_ENABLED=` |
| PowerShell | `$env:SANDBOX_ENABLED = "true"` | `Remove-Item Env:SANDBOX_ENABLED` |

The setting lasts only for that terminal window. Then start the server as in section 3.

Quick smoke test of the image alone (PowerShell). It should print one JSON line containing `"final_output": "2\n"`:

```powershell
'{"code":"print(1+1)","stdin_inputs":[],"max_steps":500}' | docker run --rm -i --network none codescope-sandbox:latest
```

---

## 6. Quick manual check of the endpoints (PowerShell)

Start the server first (section 3), then in a second PowerShell window:

```powershell
# 1) Is the server alive?
Invoke-RestMethod http://127.0.0.1:8000/health

# 2) Run code (Phase 1) and save it (Phase 2)
$code = "arr = [5, 2, 4, 1]`nprint(sorted(arr))`n"
$run = Invoke-RestMethod -Method Post -Uri http://127.0.0.1:8000/api/v1/execute -ContentType "application/json" -Body (@{ code = $code; stdin_inputs = @() } | ConvertTo-Json)
$run.success          # True
$run.final_output     # [1, 2, 4, 5]
$run.steps.Count      # number of recorded steps
$run.session_id       # the saved run's ID

# 3) Read it back (Phase 2)
Invoke-RestMethod http://127.0.0.1:8000/api/v1/sessions
Invoke-RestMethod "http://127.0.0.1:8000/api/v1/sessions/$($run.session_id)"

# 4) Ask the AI to explain (Phase 4). Needs Ollama running, see section 7
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/v1/sessions/$($run.session_id)/explain" -ContentType "application/json" -Body '{"step_number": 3}'
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/v1/sessions/$($run.session_id)/explain" -ContentType "application/json" -Body '{}'

# 5) List saved explanations
Invoke-RestMethod "http://127.0.0.1:8000/api/v1/sessions/$($run.session_id)/explanations"
```

Meaning of the explain calls:

| Body | Result |
|---|---|
| `{"step_number": 3}` | Explains step 3 |
| `{}` | Explains the whole run: a summary if it worked, an error diagnosis if it failed |
| `{"step_number": 3, "force_refresh": true}` | Ignores the saved answer and asks the AI again |

The second identical call returns `"cached": true` instantly.

You can do the same in the browser: open http://127.0.0.1:8000/docs, choose an endpoint, click **Try it out**, then **Execute**.

---

## 7. Use a real local AI model (Ollama, Phase 4)

| Command | What it does |
|---|---|
| `ollama pull qwen2.5-coder:7b` | Downloads the model once (about 4 GB) |
| `ollama list` | Shows the models you have |
| `curl http://127.0.0.1:11434/api/tags` | Answers with JSON if Ollama is running |
| `set LLM_TIMEOUT_SECONDS=90` (CMD) | Gives a slow computer more time. Do this before starting the server |
| `set LLM_MODEL=qwen2.5-coder:3b` (CMD) | Uses a smaller, faster model (pull it first) |

The first request is slower because the model has to load.

Switch the explainer off completely: `set EXPLAINER_ENABLED=false`, then start the server. `/explain` then answers 503 and everything else keeps working.

---

## 8. If something goes wrong

| What you see | What it means | What to do |
|---|---|---|
| `failed to connect to the docker API ... dockerDesktopLinuxEngine` | Docker Desktop is off | Start Docker Desktop, wait for "Engine running", try again |
| `[FAIL] All Phase 4 source files are present` | A file is missing or in the wrong folder | Run `dir app\services app\models app\schemas app\api\v1` and compare with the expected files below |
| `Port 8766 is already in use` | An old test server is still running | `netstat -ano \| findstr :8766`, then `taskkill /PID <number> /F` |
| `503` from `/explain`, "Could not connect" | Ollama is not running | Start Ollama, check with `curl http://127.0.0.1:11434/api/tags` |
| `503` from `/explain`, "did not answer within" | Model too slow | Raise `LLM_TIMEOUT_SECONDS`, or use the 3b model |
| `503` from `/explain`, "disabled" | `EXPLAINER_ENABLED` is false | `set EXPLAINER_ENABLED=true` and restart |
| `502` from `/explain` | The AI server answered with an error (often a missing model) | Read the message, then `ollama pull qwen2.5-coder:7b` |
| `SandboxUnavailable` in a run result | Sandbox is on but Docker is not reachable | Start Docker Desktop, or turn the sandbox off (section 5) |
| `SandboxImageMissing` | The image was never built | Run the `docker build` command in section 5 |
| `ModuleNotFoundError` | A package is missing, or a file has the wrong name | Re-run the `pip install` line in section 2; check file names with `dir` |

Files Phase 4 needs (all under `backend\`):

```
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

Check that a file holds the right code:

| Command | Should print |
|---|---|
| `findstr /C:"class ExecutionExplanation" app\models\explanation.py` | one matching line |
| `findstr /C:"class ExplainRequest" app\schemas\explanation.py` | one matching line |
| `findstr /C:"def generate_explanation" app\services\explainer_service.py` | one matching line |

---

## 9. Reset and commit

| Command | What it does |
|---|---|
| `del codescope.db` | Deletes all saved runs and explanations. The file is created again on the next start |
| `git status` | Shows what changed |
| `git add .` | Stages all changes |
| `git commit -m "Phase 4: AI explainer"` | Saves the change |
| `git push` | Sends it to GitHub |

---

## Daily routine in four lines

```bat
cd C:\Users\tusha\Desktop\CodeScope\backend
venv\Scripts\activate
uvicorn app.main:app --reload
REM open http://127.0.0.1:8000/docs
```

Before a commit, run both test scripts from section 4 and wait for `ALL CHECKS PASSED` twice.
