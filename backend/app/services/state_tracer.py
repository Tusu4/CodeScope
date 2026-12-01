"""Executes user code in-process while recording a step-by-step trace."""
from __future__ import annotations

import builtins
import contextlib
import io
import math
import sys
import threading
import types
from collections import deque
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from itertools import islice
from typing import Any

from app.core.config import settings
from app.schemas.execution import TraceStep
from app.services.ast_sanitizer import BLOCKED_NAMES, USER_CODE_FILENAME

_MAX_DEPTH = 6
_MAX_ITEMS = 200
_MAX_STR_LEN = 500
_MAX_SAFE_INT = 2**53 - 1  # larger ints lose precision in JavaScript

# sys.settrace is per-thread, but redirecting sys.stdout is process-wide,
# so executions are serialized to keep concurrent requests from mixing output.
_EXECUTION_LOCK = threading.Lock()

# Everything the sanitizer blocks is also removed from the runtime builtins.
# __import__ stays because the `import` statement needs it (the sanitizer
# already prevents user code from referencing it by name).
_REMOVED_BUILTINS = BLOCKED_NAMES - {"__import__"}


class StepLimitExceeded(BaseException):
    """Raised from the trace function to abort runaway programs.

    Derives from BaseException so `except Exception:` in user code cannot swallow it.
    """

    def __init__(self, line: int, max_steps: int) -> None:
        super().__init__(f"Execution stopped after {max_steps} steps.")
        self.line = line
        self.max_steps = max_steps


@dataclass
class TracerResult:
    steps: list[TraceStep] = field(default_factory=list)
    final_output: str = ""
    error: dict[str, Any] | None = None


# --------------------------------------------------------------------------- #
# Serialization
# --------------------------------------------------------------------------- #
def _safe_repr(value: Any) -> str:
    try:
        text = repr(value)
    except Exception:
        text = f"<unrepresentable {type(value).__name__}>"
    return text if len(text) <= _MAX_STR_LEN else text[:_MAX_STR_LEN] + "..."


def _sorted_if_possible(items: list[Any]) -> list[Any]:
    try:
        return sorted(items)
    except Exception:
        return items


def _serialize(value: Any, depth: int, active: set[int]) -> Any:
    value_type = type(value)

    if value is None or value_type is bool:
        return value
    if value_type is int:
        return value if -_MAX_SAFE_INT <= value <= _MAX_SAFE_INT else _safe_repr(value)
    if value_type is float:
        return value if math.isfinite(value) else repr(value)
    if value_type is str:
        return value if len(value) <= _MAX_STR_LEN else value[:_MAX_STR_LEN] + "..."

    if value_type in (list, tuple, set, frozenset, dict):
        if id(value) in active:
            return "<circular reference>"
        if depth >= _MAX_DEPTH:
            return _safe_repr(value)

        active.add(id(value))
        try:
            total = len(value)
            if value_type is dict:
                result: Any = {
                    (k if type(k) is str else _safe_repr(k)): _serialize(v, depth + 1, active)
                    for k, v in islice(value.items(), _MAX_ITEMS)
                }
                if total > _MAX_ITEMS:
                    result["..."] = f"{total - _MAX_ITEMS} more items"
                return result

            head = list(islice(value, _MAX_ITEMS))
            if value_type in (set, frozenset):
                head = _sorted_if_possible(head)
            result = [_serialize(item, depth + 1, active) for item in head]
            if total > _MAX_ITEMS:
                result.append(f"... {total - _MAX_ITEMS} more items")
            return result
        finally:
            active.discard(id(value))

    if isinstance(value, types.FunctionType):
        return f"<function {value.__name__}>"
    if isinstance(value, type):
        return f"<class '{value.__name__}'>"
    if isinstance(value, types.ModuleType):
        return f"<module '{value.__name__}'>"

    return _safe_repr(value)


def serialize_value(value: Any) -> Any:
    """Convert any Python value into a JSON-friendly structure."""
    return _serialize(value, 0, set())


def serialize_locals(frame_locals: Mapping[str, Any]) -> dict[str, Any]:
    """Snapshot a frame's variables, skipping dunder names like __builtins__."""
    return {
        name: serialize_value(value)
        for name, value in list(frame_locals.items())
        if not (name.startswith("__") and name.endswith("__"))
    }


def _last_user_line(tb: types.TracebackType | None) -> int | None:
    line: int | None = None
    while tb is not None:
        if tb.tb_frame.f_code.co_filename == USER_CODE_FILENAME:
            line = tb.tb_lineno
        tb = tb.tb_next
    return line


# --------------------------------------------------------------------------- #
# Tracer
# --------------------------------------------------------------------------- #
class ExecutionTracer:
    """Runs a snippet under sys.settrace and records every call/line/return/exception.

    Create one instance per execution.
    """

    def __init__(
        self,
        max_steps: int | None = None,
        stdin_inputs: Sequence[str] | None = None,
    ) -> None:
        self._max_steps = max_steps if max_steps is not None else settings.MAX_EXECUTION_STEPS
        self._stdin: deque[str] = deque(stdin_inputs or [])
        self._steps: list[TraceStep] = []
        self._stdout = io.StringIO()

    def run(self, code: str) -> TracerResult:
        try:
            compiled = compile(code, USER_CODE_FILENAME, "exec")
        except SyntaxError as exc:
            # Some errors (e.g. 'return' outside function) only surface at compile time.
            return TracerResult(
                error={"type": type(exc).__name__, "message": exc.msg, "line": exc.lineno}
            )

        namespace = self._build_namespace()
        error: dict[str, Any] | None = None

        with _EXECUTION_LOCK, contextlib.redirect_stdout(self._stdout):
            try:
                sys.settrace(self._trace)
                exec(compiled, namespace)  # noqa: S102 - code was validated by ast_sanitizer
            except StepLimitExceeded as exc:
                error = {
                    "type": "StepLimitExceeded",
                    "message": (
                        f"Execution stopped after {exc.max_steps} steps. "
                        "The program may contain an infinite loop or be too long to visualize."
                    ),
                    "line": exc.line,
                }
            except (Exception, SystemExit) as exc:
                error = {
                    "type": type(exc).__name__,
                    "message": str(exc),
                    "line": _last_user_line(exc.__traceback__),
                }
            finally:
                sys.settrace(None)

        return TracerResult(
            steps=self._steps,
            final_output=self._stdout.getvalue(),
            error=error,
        )

    # -- internals ---------------------------------------------------------- #
    def _build_namespace(self) -> dict[str, Any]:
        safe_builtins = {
            name: obj
            for name, obj in vars(builtins).items()
            if name not in _REMOVED_BUILTINS
        }
        safe_builtins["input"] = self._input
        return {"__builtins__": safe_builtins, "__name__": "__main__"}

    def _input(self, prompt: object = "") -> str:
        if prompt:
            sys.stdout.write(str(prompt))
        if not self._stdin:
            raise EOFError("input() was called but no more stdin_inputs are available.")
        return self._stdin.popleft()

    def _trace(self, frame: types.FrameType, event: str, arg: Any) -> Callable[..., Any] | None:
        # Ignore FastAPI, stdlib and this module's own frames.
        if frame.f_code.co_filename != USER_CODE_FILENAME:
            return None

        if len(self._steps) >= self._max_steps:
            raise StepLimitExceeded(frame.f_lineno, self._max_steps)

        self._steps.append(
            TraceStep(
                step=len(self._steps) + 1,
                line=frame.f_lineno,
                event=event,  # type: ignore[arg-type]
                function_name=frame.f_code.co_name,
                locals=serialize_locals(frame.f_locals),
                stdout=self._stdout.getvalue(),
                return_value=serialize_value(arg) if event == "return" else None,
            )
        )
        return self._trace