from typing import Any, Literal

from pydantic import BaseModel, Field

DEFAULT_CODE = (
    "numbers = [3, 1, 2]\n"
    "total = 0\n"
    "for n in numbers:\n"
    "    total += n\n"
    "print(total)\n"
)


class ExecutionRequest(BaseModel):
    code: str = Field(
        default=DEFAULT_CODE,
        min_length=1,
        max_length=20_000,
        description="Python source code to execute and trace.",
    )
    stdin_inputs: list[str] = Field(
        default_factory=list,
        description="Values returned, in order, by successive input() calls.",
    )


class TraceStep(BaseModel):
    step: int
    line: int
    event: Literal["line", "call", "return", "exception"]
    function_name: str
    locals: dict[str, Any]
    stdout: str = Field(description="Cumulative stdout up to this step.")
    return_value: Any = Field(
        default=None,
        description="Only populated on 'return' events.",
    )


class ExecutionResponse(BaseModel):
    success: bool
    steps: list[TraceStep] = Field(default_factory=list)
    final_output: str = ""
    error: dict[str, Any] | None = Field(
        default=None,
        description="Contains 'type', 'message' and 'line' when execution fails.",
    )
    session_id: str | None = Field(
        default=None,
        description="ID of the saved run, or null if it could not be persisted.",
    )