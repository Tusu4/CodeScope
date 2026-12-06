import logging

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, load_only

from app.models.session import ExecutionSession
from app.schemas.execution import ExecutionRequest, ExecutionResponse
from app.schemas.session import SessionDetail, SessionSummary

logger = logging.getLogger(__name__)

CODE_PREVIEW_LENGTH = 120


def _code_preview(code: str) -> str:
    collapsed = " ".join(code.split())
    if len(collapsed) <= CODE_PREVIEW_LENGTH:
        return collapsed
    return collapsed[:CODE_PREVIEW_LENGTH] + "..."


def save_execution(
    db: Session, request: ExecutionRequest, response: ExecutionResponse
) -> str | None:
    """Persist one run. Returns the new session id, or None if the write failed.

    A storage failure must never break code execution, so errors are logged and swallowed.
    """
    record = ExecutionSession(
        code=request.code,
        stdin_inputs_json=list(request.stdin_inputs),
        success=response.success,
        final_output=response.final_output,
        error_json=response.error,
        steps_json=[step.model_dump(mode="json") for step in response.steps],
        step_count=len(response.steps),
    )
    try:
        db.add(record)
        db.commit()
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Failed to persist execution session")
        return None
    return record.id


def list_sessions(db: Session, limit: int, offset: int) -> list[SessionSummary]:
    # steps_json is the heavy column, so it is deliberately not loaded for the list view.
    stmt = (
        select(ExecutionSession)
        .options(
            load_only(
                ExecutionSession.id,
                ExecutionSession.code,
                ExecutionSession.success,
                ExecutionSession.step_count,
                ExecutionSession.created_at,
            )
        )
        .order_by(ExecutionSession.created_at.desc(), ExecutionSession.id.desc())
        .limit(limit)
        .offset(offset)
    )
    return [
        SessionSummary(
            id=row.id,
            success=row.success,
            step_count=row.step_count,
            created_at=row.created_at,
            code_preview=_code_preview(row.code),
        )
        for row in db.scalars(stmt).all()
    ]


def get_session_detail(db: Session, session_id: str) -> SessionDetail | None:
    record = db.get(ExecutionSession, session_id)
    if record is None:
        return None
    return SessionDetail(
        id=record.id,
        code=record.code,
        stdin_inputs=record.stdin_inputs_json,
        success=record.success,
        step_count=record.step_count,
        steps=record.steps_json,  # type: ignore[arg-type]  (validated into TraceStep by Pydantic)
        final_output=record.final_output,
        error=record.error_json,
        created_at=record.created_at,
    )