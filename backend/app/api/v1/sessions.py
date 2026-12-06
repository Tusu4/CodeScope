from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.session import SessionDetail, SessionSummary
from app.services.session_service import get_session_detail, list_sessions

router = APIRouter()


@router.get("/sessions", response_model=list[SessionSummary])
def list_execution_sessions(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[SessionSummary]:
    return list_sessions(db, limit=limit, offset=offset)


@router.get("/sessions/{session_id}", response_model=SessionDetail)
def get_execution_session(
    session_id: str, db: Session = Depends(get_db)
) -> SessionDetail:
    detail = get_session_detail(db, session_id)
    if detail is None:
        raise HTTPException(status_code=404, detail="Session not found.")
    return detail