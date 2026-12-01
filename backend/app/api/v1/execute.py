from fastapi import APIRouter

from app.core.config import settings
from app.schemas.execution import ExecutionRequest, ExecutionResponse
from app.services.ast_sanitizer import CodeRejectedError, validate_code
from app.services.state_tracer import ExecutionTracer

router = APIRouter()


@router.post("/execute", response_model=ExecutionResponse)
def execute_code(request: ExecutionRequest) -> ExecutionResponse:
    # Plain `def` so FastAPI runs this in its threadpool and the event loop stays free.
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