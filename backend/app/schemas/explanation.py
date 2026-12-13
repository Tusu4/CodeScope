from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

ExplanationMode = Literal["step", "error", "summary"]


class ExplainRequest(BaseModel):
    step_number: int | None = Field(
        default=None,
        description=(
            "1-based trace step to explain. Leave null to explain the whole run: "
            "an error diagnosis if the run failed, otherwise an algorithm summary."
        ),
    )
    force_refresh: bool = Field(
        default=False,
        description="Ignore any cached explanation and ask the LLM again.",
    )


class ExplainResponse(BaseModel):
    session_id: str
    step_number: int | None
    mode: ExplanationMode
    explanation: str
    model: str
    cached: bool


class ExplanationItem(BaseModel):
    session_id: str
    step_number: int | None
    mode: ExplanationMode
    explanation: str
    model: str
    created_at: datetime