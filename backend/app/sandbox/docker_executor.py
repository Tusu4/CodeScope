"""Runs user code inside a hardened, ephemeral Docker container (host side)."""
from __future__ import annotations

import json
import logging
import shutil
import subprocess
import threading
import uuid
from collections.abc import Sequence
from typing import Any

from app.core.config import settings
from app.schemas.execution import TraceStep
from app.services.state_tracer import TracerResult

logger = logging.getLogger(__name__)

# Caps how many containers run at once so a burst of requests cannot exhaust the machine.
_MAX_CONCURRENT_CONTAINERS = 4
_CONTAINER_SLOTS = threading.BoundedSemaphore(_MAX_CONCURRENT_CONTAINERS)

_CLEANUP_TIMEOUT_SECONDS = 10.0
_STDERR_TAIL_CHARS = 500
_SIGKILL_EXIT_CODE = 137

_DAEMON_DOWN_MARKERS = (
    "cannot connect to the docker daemon",
    "error during connect",
    "is the docker daemon running",
    "dockerdesktoplinuxengine",
    "docker_engine",
)
_IMAGE_MISSING_MARKERS = (
    "unable to find image",
    "no such image",
    "pull access denied",
    "repository does not exist",
)


def _failure(error_type: str, message: str) -> TracerResult:
    return TracerResult(error={"type": error_type, "message": message, "line": None})


def _build_command(docker_bin: str, container_name: str) -> list[str]:
    return [
        docker_bin, "run",
        "--rm", "-i",
        "--name", container_name,
        "--pull", "never",
        "--network", "none",
        "--read-only",
        "--tmpfs", "/tmp:rw,noexec,nosuid,size=16m",
        "--memory", settings.SANDBOX_MEMORY_LIMIT,
        "--memory-swap", settings.SANDBOX_MEMORY_LIMIT,
        "--cpus", settings.SANDBOX_CPUS,
        "--pids-limit", str(settings.SANDBOX_PIDS_LIMIT),
        "--cap-drop", "ALL",
        "--security-opt", "no-new-privileges",
        "--user", "10001:10001",
        settings.SANDBOX_IMAGE,
    ]


def _force_remove(docker_bin: str, container_name: str) -> None:
    """Kill and delete a container. Killing the `docker run` CLI does not stop the container."""
    try:
        subprocess.run(
            [docker_bin, "rm", "-f", container_name],
            capture_output=True,
            timeout=_CLEANUP_TIMEOUT_SECONDS,
            check=False,
        )
    except (subprocess.SubprocessError, OSError):
        logger.warning("Could not remove container %s", container_name, exc_info=True)


def _parse_result(stdout: str) -> TracerResult:
    try:
        data: Any = json.loads(stdout)
        steps = [TraceStep.model_validate(item) for item in data["steps"]]
        final_output = data["final_output"]
        error = data["error"]
        if not isinstance(final_output, str) or not (error is None or isinstance(error, dict)):
            raise TypeError("unexpected field types")
    except (ValueError, KeyError, TypeError):
        logger.exception("Sandbox returned malformed output")
        return _failure("SandboxProtocolError", "The sandbox returned malformed output.")
    return TracerResult(steps=steps, final_output=final_output, error=error)


def _classify_failure(returncode: int, stderr: str) -> TracerResult:
    lowered = stderr.lower()

    if any(marker in lowered for marker in _DAEMON_DOWN_MARKERS):
        return _failure(
            "SandboxUnavailable",
            "The Docker daemon is not reachable. Start Docker Desktop, "
            "or set SANDBOX_ENABLED=false to run without the sandbox.",
        )
    if any(marker in lowered for marker in _IMAGE_MISSING_MARKERS):
        return _failure(
            "SandboxImageMissing",
            f"Sandbox image '{settings.SANDBOX_IMAGE}' was not found. Build it with: "
            f"docker build -f Dockerfile.sandbox -t {settings.SANDBOX_IMAGE} .",
        )
    if returncode == _SIGKILL_EXIT_CODE:
        return _failure(
            "SandboxMemoryLimit",
            f"The process was killed, most likely for exceeding the "
            f"{settings.SANDBOX_MEMORY_LIMIT} memory limit.",
        )

    logger.error("Sandbox failed (exit %s): %s", returncode, stderr.strip()[-_STDERR_TAIL_CHARS:])
    return _failure(
        "SandboxError",
        f"The sandbox failed with exit code {returncode}: "
        f"{stderr.strip()[-_STDERR_TAIL_CHARS:] or 'no details available'}",
    )


def run_in_docker(
    code: str,
    stdin_inputs: Sequence[str],
    max_steps: int,
) -> TracerResult:
    """Execute `code` inside a locked-down container and map the result to a TracerResult."""
    docker_bin = shutil.which("docker")
    if docker_bin is None:
        return _failure(
            "SandboxUnavailable",
            "Docker CLI was not found. Install Docker Desktop, "
            "or set SANDBOX_ENABLED=false to run without the sandbox.",
        )

    timeout = settings.SANDBOX_TIMEOUT_SECONDS
    payload = json.dumps(
        {
            "code": code,
            "stdin_inputs": list(stdin_inputs),
            "max_steps": max_steps,
            "timeout_seconds": timeout,
        }
    )
    container_name = f"codescope-{uuid.uuid4().hex[:12]}"
    command = _build_command(docker_bin, container_name)

    with _CONTAINER_SLOTS:
        try:
            completed = subprocess.run(
                command,
                input=payload,
                capture_output=True,
                encoding="utf-8",
                errors="replace",
                timeout=timeout,
                check=False,
            )
        except subprocess.TimeoutExpired:
            _force_remove(docker_bin, container_name)
            return _failure(
                "SandboxTimeout",
                f"Execution exceeded the {timeout:g}s time limit and was terminated.",
            )
        except OSError as exc:
            logger.exception("Could not start Docker")
            return _failure("SandboxUnavailable", f"Could not start Docker: {exc}")

    stdout = (completed.stdout or "").strip()
    if completed.returncode == 0 and stdout:
        return _parse_result(stdout)
    return _classify_failure(completed.returncode, completed.stderr or "")