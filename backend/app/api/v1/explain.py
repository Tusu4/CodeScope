from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.explanation import explanation_key
from app.schemas.explanation import ExplainRequest, ExplainResponse, ExplanationItem
from app.services.explainer_service import (
    ExplainerError,
    ensure_enabled,
    generate_explanation,
    validate_step_number,
)
from app.services.session_service import (
    get_cached_explanation,
    get_session_detail,
    list_explanations,
    save_explanation,
    session_exists,
)

router = APIRouter()


@router.post(
    "/sessions/{session_id}/explain",
    response_model=ExplainResponse,
    responses={
        400: {"description": "step_number is out of range for this session's trace."},
        404: {"description": "Session not found."},
        502: {"description": "The LLM server answered with an error or an unusable response."},
        503: {"description": "The explainer is disabled, or the LLM server is unreachable or too slow."},
    },
)
def explain_session(
    session_id: str,
    body: ExplainRequest,
    db: Session = Depends(get_db),
) -> ExplainResponse:
    """Explain one trace step, or the whole run (error diagnosis or algorithm summary).

    Explanations are cached per (session_id, step_number); pass force_refresh to regenerate.
    """
    session = get_session_detail(db, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found.")

    key = explanation_key(body.step_number)
    try:
        validate_step_number(session, body.step_number)
        ensure_enabled()

        if not body.force_refresh:
            cached = get_cached_explanation(db, session_id, key)
            if cached is not None:
                return ExplainResponse(
                    session_id=session_id,
                    step_number=body.step_number,
                    mode=cached.mode,  # type: ignore[arg-type]  (validated by Pydantic)
                    explanation=cached.explanation,
                    model=cached.model,
                    cached=True,
                )

        result = generate_explanation(session, body.step_number)
    except ExplainerError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc

    save_explanation(db, session_id, key, result.mode, result.explanation, result.model)
    return ExplainResponse(
        session_id=session_id,
        step_number=body.step_number,
        mode=result.mode,
        explanation=result.explanation,
        model=result.model,
        cached=False,
    )


@router.get(
    "/sessions/{session_id}/explanations",
    response_model=list[ExplanationItem],
    responses={404: {"description": "Session not found."}},
)
def list_session_explanations(
    session_id: str, db: Session = Depends(get_db)
) -> list[ExplanationItem]:
    """All explanations already generated for a session (whole-run entry first, then steps)."""
    if not session_exists(db, session_id):
        raise HTTPException(status_code=404, detail="Session not found.")
    return list_explanations(db, session_id)