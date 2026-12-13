from fastapi import APIRouter

from app.api.v1.execute import router as execute_router
from app.api.v1.explain import router as explain_router
from app.api.v1.sessions import router as sessions_router

api_router = APIRouter()
api_router.include_router(execute_router, tags=["execution"])
api_router.include_router(sessions_router, tags=["sessions"])
api_router.include_router(explain_router, tags=["explanations"])