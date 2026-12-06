```markdown
# CodeScope — Phase 3 Docker Sandbox Cheatsheet

## 1. What We Did
* Built a **Docker sandbox** (`Dockerfile.sandbox`, `app/sandbox/runner.py`, and `app/sandbox/docker_executor.py`) so Python code can run inside a temporary, locked-down container instead of directly on the main server[cite: 3, 4, 5].

* Added sandbox settings (`SANDBOX_ENABLED`, `SANDBOX_IMAGE`, `SANDBOX_TIMEOUT_SECONDS`, `SANDBOX_MEMORY_LIMIT`, `SANDBOX_CPUS`, `SANDBOX_PIDS_LIMIT`) in `app/core/config.py` and wired execution routing in `app/api/v1/execute.py`[cite: 3, 4].

* Added an automated test script at `scripts/test_sandbox.ps1` that checks prerequisites, builds the image, tests container locks, tests the API, and cleans up after itself.



## 2. Why We Did It
* **Keep the server safe:** If someone runs an infinite loop, heavy memory code, or a crashy script, it stays trapped inside a disposable container and cannot freeze or crash the main API[cite: 2, 3, 4].

* **Lock down risky actions:** Containers run with no internet (`--network none`), read-only files (`--read-only`), dropped Linux privileges (`--cap-drop ALL`), a non-root user, and strict CPU, RAM, and process limits[cite: 4, 5, 6].

* **Keep local work easy:** `SANDBOX_ENABLED=false` lets you run in-process without Docker when developing locally, while `SANDBOX_ENABLED=true` turns on full container isolation with the same trace steps and SQLite history[cite: 3, 4, 7].


## 3. How To Run & Test It

### Run the Full Automated Check (Safest Way to Test)

```powershell
cd C:\Users\tusha\Desktop\CodeScope\backend
powershell -ExecutionPolicy Bypass -File .\scripts\test_sandbox.ps1
```

### Start the API with Docker Sandbox ON

```powershell
cd C:\Users\tusha\Desktop\CodeScope\backend
.\venv\Scripts\activate
$env:SANDBOX_ENABLED = "true"
uvicorn app.main:app --reload --port 8000
```

### Start the API in Local Mode (Without Docker Sandbox)

```powershell
cd C:\Users\tusha\Desktop\CodeScope\backend
.\venv\Scripts\activate
$env:SANDBOX_ENABLED = "false"
uvicorn app.main:app --reload --port 8000

```

### Rebuild the Sandbox Image (If Sandbox or Tracer Files Change)

```powershell
cd C:\Users\tusha\Desktop\CodeScope\backend
docker build -f Dockerfile.sandbox -t codescope-sandbox:latest .[cite: 7]

```

```

```