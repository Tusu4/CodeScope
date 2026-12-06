"""Sandbox entrypoint, executed inside the container.

Reads one JSON job from stdin and writes exactly one JSON result to stdout:
    job    = {"code": str, "stdin_inputs": [str], "max_steps": int, "timeout_seconds": float?}
    result = {"steps": [...], "final_output": str, "error": {...} | null}

User print() output is captured by the tracer and travels inside the JSON. On top of that,
file descriptor 1 is redirected to stderr, so nothing else can ever corrupt the protocol stream.
"""
from __future__ import annotations

import faulthandler
import json
import os
import sys
from dataclasses import dataclass
from typing import Any, TextIO

from app.services.ast_sanitizer import CodeRejectedError, validate_code
from app.services.state_tracer import ExecutionTracer

_WATCHDOG_MARGIN_SECONDS = 1.0


@dataclass(frozen=True)
class Job:
    code: str
    stdin_inputs: list[str]
    max_steps: int
    timeout_seconds: float | None


def _parse_job(raw: str) -> Job:
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError("Job must be a JSON object.")

    code = data.get("code")
    if not isinstance(code, str):
        raise ValueError("'code' must be a string.")

    stdin_inputs = data.get("stdin_inputs", [])
    if not isinstance(stdin_inputs, list) or not all(isinstance(i, str) for i in stdin_inputs):
        raise ValueError("'stdin_inputs' must be a list of strings.")

    max_steps = data.get("max_steps")
    if isinstance(max_steps, bool) or not isinstance(max_steps, int) or max_steps < 1:
        raise ValueError("'max_steps' must be a positive integer.")

    timeout_seconds = data.get("timeout_seconds")
    if timeout_seconds is not None and (
        isinstance(timeout_seconds, bool)
        or not isinstance(timeout_seconds, (int, float))
        or timeout_seconds <= 0
    ):
        raise ValueError("'timeout_seconds' must be a positive number.")

    return Job(
        code=code,
        stdin_inputs=stdin_inputs,
        max_steps=max_steps,
        timeout_seconds=float(timeout_seconds) if timeout_seconds is not None else None,
    )


def _error_result(error_type: str, message: str, line: int | None = None) -> dict[str, Any]:
    return {
        "steps": [],
        "final_output": "",
        "error": {"type": error_type, "message": message, "line": line},
    }


def _execute(job: Job) -> dict[str, Any]:
    try:
        validate_code(job.code)  # defense in depth: the host already validated
    except CodeRejectedError as exc:
        return {"steps": [], "final_output": "", "error": exc.to_dict()}

    result = ExecutionTracer(
        max_steps=job.max_steps,
        stdin_inputs=job.stdin_inputs,
    ).run(job.code)

    return {
        "steps": [step.model_dump(mode="json") for step in result.steps],
        "final_output": result.final_output,
        "error": result.error,
    }


def _emit(stream: TextIO, payload: dict[str, Any]) -> None:
    stream.write(json.dumps(payload))
    stream.flush()


def main() -> int:
    # Keep a private handle to the real stdout, then point fd 1 at stderr.
    protocol_out = os.fdopen(os.dup(1), "w", encoding="utf-8")
    os.dup2(2, 1)

    try:
        job = _parse_job(sys.stdin.read())
    except ValueError as exc:  # includes json.JSONDecodeError
        _emit(protocol_out, _error_result("SandboxProtocolError", str(exc)))
        return 0

    # faulthandler's watchdog runs in a C thread without the GIL, so it can still kill the
    # process while user code is stuck inside a long C call such as sum(range(10**10)).
    if job.timeout_seconds is not None:
        faulthandler.dump_traceback_later(
            job.timeout_seconds + _WATCHDOG_MARGIN_SECONDS, exit=True
        )

    payload = _execute(job)
    faulthandler.cancel_dump_traceback_later()
    _emit(protocol_out, payload)
    return 0


if __name__ == "__main__":
    sys.exit(main())