import logging
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, load_only

from app.models.explanation import ExecutionExplanation, step_from_key
from app.models.session import ExecutionSession
from app.schemas.execution import ExecutionRequest, ExecutionResponse
from app.schemas.explanation import ExplanationItem
from app.schemas.session import SessionDetail, SessionSummary

logger = logging.getLogger(__name__)

CODE_PREVIEW_LENGTH = 120


def _code_preview(code: str) -> str:
    collapsed = " ".join(code.split())
    if len(collapsed) <= CODE_PREVIEW_LENGTH:
        return collapsed
    return collapsed[:CODE_PREVIEW_LENGTH] + "..."


# --------------------------------------------------------------------------- #
# Execution sessions (Phase 2)
# --------------------------------------------------------------------------- #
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


def session_exists(db: Session, session_id: str) -> bool:
    """Cheap existence check that does not load the large steps_json column."""
    stmt = select(ExecutionSession.id).where(ExecutionSession.id == session_id)
    return db.scalar(stmt) is not None


# --------------------------------------------------------------------------- #
# Explanation cache (Phase 4)
# --------------------------------------------------------------------------- #
def _explanation_stmt(session_id: str, step_key: int):
    return select(ExecutionExplanation).where(
        ExecutionExplanation.session_id == session_id,
        ExecutionExplanation.step_number == step_key,
    )


def get_cached_explanation(
    db: Session, session_id: str, step_key: int
) -> ExecutionExplanation | None:
    return db.scalar(_explanation_stmt(session_id, step_key))


def save_explanation(
    db: Session,
    session_id: str,
    step_key: int,
    mode: str,
    explanation: str,
    model: str,
) -> bool:
    """Insert or overwrite the cached explanation for (session_id, step_key).

    Returns False if the write failed. A failed cache write must not lose an explanation
    the caller already has, so errors are logged and swallowed.
    """
    now = datetime.now(timezone.utc)

    def _apply(record: ExecutionExplanation) -> None:
        record.mode = mode
        record.explanation = explanation
        record.model = model
        record.created_at = now

    try:
        existing = get_cached_explanation(db, session_id, step_key)
        if existing is not None:
            _apply(existing)
        else:
            record = ExecutionExplanation(session_id=session_id, step_number=step_key)
            _apply(record)
            db.add(record)
        db.commit()
        return True
    except IntegrityError:
        # A concurrent request inserted the same (session_id, step_number) first: update that row.
        db.rollback()
        try:
            existing = get_cached_explanation(db, session_id, step_key)
            if existing is None:
                return False
            _apply(existing)
            db.commit()
            return True
        except SQLAlchemyError:
            db.rollback()
            logger.exception("Failed to update cached explanation after conflict")
            return False
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Failed to persist explanation")
        return False


def list_explanations(db: Session, session_id: str) -> list[ExplanationItem]:
    stmt = (
        select(ExecutionExplanation)
        .where(ExecutionExplanation.session_id == session_id)
        .order_by(ExecutionExplanation.step_number.asc())
    )
    return [
        ExplanationItem(
            session_id=row.session_id,
            step_number=step_from_key(row.step_number),
            mode=row.mode,  # type: ignore[arg-type]  (validated against the Literal by Pydantic)
            explanation=row.explanation,
            model=row.model,
            created_at=row.created_at,
        )
        for row in db.scalars(stmt).all()
    ]