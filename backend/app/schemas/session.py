from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.schemas.execution import TraceStep


class SessionSummary(BaseModel):
    id: str
    success: bool
    step_count: int
    created_at: datetime
    code_preview: str


class SessionDetail(BaseModel):
    id: str
    code: str
    stdin_inputs: list[str]
    success: bool
    step_count: int
    steps: list[TraceStep]
    final_output: str
    error: dict[str, Any] | None
    created_at: datetime