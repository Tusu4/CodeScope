from fastapi import APIRouter

from app.api.v1.execute import router as execute_router

api_router = APIRouter()
api_router.include_router(execute_router, tags=["execution"])