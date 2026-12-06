from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.schemas.execution import ExecutionRequest, ExecutionResponse
from app.services.ast_sanitizer import CodeRejectedError, validate_code
from app.services.session_service import save_execution
from app.services.state_tracer import ExecutionTracer

router = APIRouter()


def _run_execution(request: ExecutionRequest) -> ExecutionResponse:
    try:
        validate_code(request.code)
    except CodeRejectedError as exc:
        return ExecutionResponse(success=False, error=exc.to_dict())

    tracer = ExecutionTracer(
        max_steps=settings.MAX_EXECUTION_STEPS,
        stdin_inputs=request.stdin_inputs,
    )
    result = tracer.run(request.code)

    return ExecutionResponse(
        success=result.error is None,
        steps=result.steps,
        final_output=result.final_output,
        error=result.error,
    )


@router.post("/execute", response_model=ExecutionResponse)
def execute_code(
    request: ExecutionRequest, db: Session = Depends(get_db)
) -> ExecutionResponse:
    response = _run_execution(request)
    response.session_id = save_execution(db, request, response)
    return response