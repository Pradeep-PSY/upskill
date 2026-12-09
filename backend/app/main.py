from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .config import Settings
from .db import SessionLocal
from .routers import coaches, learners, students
from .services import ServiceError


settings = Settings()
app = FastAPI(title="Upskill")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ServiceError)
async def service_error_handler(request: Request, exc: ServiceError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": exc.message}},
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={"error": {"code": "validation_error", "message": "Invalid request"}},
    )


@app.exception_handler(SQLAlchemyError)
async def database_error_handler(request: Request, exc: SQLAlchemyError):
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "database_error", "message": "Database operation failed"}},
    )


@app.get("/api/health")
def health():
    session: Session = SessionLocal()
    try:
        session.execute(text("SELECT 1"))
        return {"status": "ok"}
    finally:
        session.close()


app.include_router(coaches.router, prefix="/api")
app.include_router(students.router, prefix="/api")
app.include_router(learners.router, prefix="/api")
