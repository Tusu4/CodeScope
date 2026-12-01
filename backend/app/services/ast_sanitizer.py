"""Static (AST-level) validation of untrusted user code."""
from __future__ import annotations

import ast
from typing import Any

USER_CODE_FILENAME = "<string>"

BLOCKED_MODULES: frozenset[str] = frozenset(
    {"os", "sys", "subprocess", "socket", "shutil", "pathlib", "importlib"}
)
# Additional modules that give file/process/introspection access.
EXTRA_BLOCKED_MODULES: frozenset[str] = frozenset(
    {
        "builtins", "ctypes", "multiprocessing", "threading", "signal",
        "inspect", "gc", "pickle", "marshal", "tempfile", "runpy", "io",
        "codecs", "glob", "fileinput", "urllib", "http",
    }
)
_ALL_BLOCKED_MODULES = BLOCKED_MODULES | EXTRA_BLOCKED_MODULES

BLOCKED_CALLS: frozenset[str] = frozenset(
    {"eval", "exec", "compile", "open", "__import__"}
)
# Names that allow reflection or escaping the namespace.
EXTRA_BLOCKED_NAMES: frozenset[str] = frozenset(
    {
        "__builtins__", "globals", "locals", "vars", "getattr", "setattr",
        "delattr", "breakpoint", "exit", "quit", "help",
    }
)
BLOCKED_NAMES: frozenset[str] = BLOCKED_CALLS | EXTRA_BLOCKED_NAMES

# Attribute access commonly used for sandbox-escape tricks.
BLOCKED_ATTRIBUTES: frozenset[str] = frozenset(
    {
        "__class__", "__bases__", "__base__", "__mro__", "__subclasses__",
        "__globals__", "__code__", "__closure__", "__dict__", "__builtins__",
        "__import__", "__getattribute__", "__reduce__", "__reduce_ex__",
        "__loader__", "__spec__", "gi_frame", "gi_code", "cr_frame",
        "ag_frame", "tb_frame", "f_globals", "f_locals", "f_builtins",
        "f_back", "f_code",
    }
)


class CodeRejectedError(Exception):
    """Base class for code rejected before execution."""

    error_type: str = "CodeRejectedError"

    def __init__(
        self, message: str, line: int | None = None, error_type: str | None = None
    ) -> None:
        super().__init__(message)
        self.message = message
        self.line = line
        if error_type:
            self.error_type = error_type

    def to_dict(self) -> dict[str, Any]:
        return {"type": self.error_type, "message": self.message, "line": self.line}


class CodeSyntaxError(CodeRejectedError):
    error_type = "SyntaxError"


class SecurityViolationError(CodeRejectedError):
    error_type = "SecurityViolationError"


def _catches_base_exception(handler_type: ast.expr | None) -> bool:
    if handler_type is None:
        return True
    candidates = handler_type.elts if isinstance(handler_type, ast.Tuple) else [handler_type]
    return any(isinstance(c, ast.Name) and c.id == "BaseException" for c in candidates)


def _find_violations(tree: ast.AST) -> list[tuple[int, str]]:
    violations: list[tuple[int, str]] = []

    for node in ast.walk(tree):
        line = getattr(node, "lineno", 1)

        if isinstance(node, ast.Import):
            for alias in node.names:
                root = alias.name.split(".")[0]
                if root in _ALL_BLOCKED_MODULES:
                    violations.append(
                        (line, f"Importing '{root}' is not allowed for security reasons.")
                    )

        elif isinstance(node, ast.ImportFrom):
            root = (node.module or "").split(".")[0]
            if root in _ALL_BLOCKED_MODULES:
                violations.append(
                    (line, f"Importing from '{root}' is not allowed for security reasons.")
                )

        elif isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
            if node.id in BLOCKED_NAMES:
                violations.append(
                    (line, f"Use of '{node.id}' is not allowed for security reasons.")
                )

        elif isinstance(node, ast.Attribute):
            if node.attr in BLOCKED_ATTRIBUTES:
                violations.append(
                    (line, f"Access to attribute '{node.attr}' is not allowed for security reasons.")
                )

        elif isinstance(node, ast.ExceptHandler):
            if _catches_base_exception(node.type):
                violations.append(
                    (
                        line,
                        "Bare 'except:' and 'except BaseException' are not allowed because "
                        "they would swallow the execution-step guard. Use 'except Exception:'.",
                    )
                )

    return violations


def validate_code(code: str) -> ast.Module:
    """Parse and security-check user code.

    Raises:
        CodeSyntaxError: the code cannot be parsed.
        SecurityViolationError: the code uses a blocked import, call or attribute.
    """
    try:
        tree = ast.parse(code, filename=USER_CODE_FILENAME, mode="exec")
    except SyntaxError as exc:
        raise CodeSyntaxError(
            exc.msg, exc.lineno, error_type=type(exc).__name__
        ) from exc
    except (ValueError, RecursionError) as exc:
        raise CodeSyntaxError(str(exc) or "Code could not be parsed.") from exc

    violations = _find_violations(tree)
    if violations:
        line, message = min(violations, key=lambda v: v[0])
        raise SecurityViolationError(message, line)

    return tree