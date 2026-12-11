from contextlib import asynccontextmanager
import os
import re
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError
from app import models
from app.database import engine, SessionLocal
from app.auth import hash_password
from app.routers import auth_routes, book_routes, loan_routes, purchase_routes

models.Base.metadata.create_all(bind=engine)


def migrate_legacy_book_columns():
    book_columns = {
        column["name"] for column in inspect(engine).get_columns("books")
    }
    missing_columns = {
        "category": "VARCHAR NOT NULL DEFAULT 'General'",
        "total_copies": "INTEGER NOT NULL DEFAULT 1",
        "available_copies": "INTEGER NOT NULL DEFAULT 1",
        "price": "NUMERIC(10, 2) NOT NULL DEFAULT 0.00",
    }
    columns_to_add = {
        name: definition
        for name, definition in missing_columns.items()
        if name not in book_columns
    }
    if not columns_to_add:
        return

    with engine.begin() as connection:
        for name, definition in columns_to_add.items():
            connection.execute(
                text(f"ALTER TABLE books ADD COLUMN {name} {definition}")
            )

        if "is_available" in book_columns:
            if "total_copies" in columns_to_add:
                connection.execute(
                    text(
                        """
                        UPDATE books
                        SET total_copies = MAX(
                            1,
                            (SELECT COUNT(*)
                             FROM borrow_records
                             WHERE borrow_records.book_id = books.id
                               AND COALESCE(borrow_records.returned, 0) = 0)
                            + CASE WHEN COALESCE(is_available, 1) != 0
                                   THEN 1 ELSE 0 END
                        )
                        """
                    )
                )
            if "available_copies" in columns_to_add:
                connection.execute(
                    text(
                        """
                        UPDATE books
                        SET available_copies =
                            CASE WHEN COALESCE(is_available, 1) != 0
                                 THEN 1 ELSE 0 END
                        """
                    )
                )


def seed_admin():
    with SessionLocal() as db:
        if (
            db.query(models.User)
            .filter(models.User.role == "admin")
            .first()
            is not None
        ):
            return

        username = os.environ.get("LIBRARY_ADMIN_USERNAME", "admin").strip().lower()
        password = os.environ.get("LIBRARY_ADMIN_PASSWORD")
        if not re.fullmatch(r"[a-z0-9_.-]{3,32}", username):
            raise RuntimeError("LIBRARY_ADMIN_USERNAME must be 3-32 valid characters")
        if (
            password is None
            or len(password) < 12
            or len(password.encode("utf-8")) > 72
        ):
            raise RuntimeError(
                "Set LIBRARY_ADMIN_PASSWORD to a unique password between 12 "
                "and 72 UTF-8 bytes"
            )
        if db.query(models.User).filter(models.User.username == username).first():
            raise RuntimeError(
                "The configured admin username already belongs to a non-admin user"
            )

        db.add(
            models.User(
                username=username,
                password_hash=hash_password(password),
                role="admin",
            )
        )
        try:
            db.commit()
        except IntegrityError as error:
            db.rollback()
            raise RuntimeError("Could not create the initial admin account") from error


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None, None]:
    migrate_legacy_book_columns()
    seed_admin()
    yield


app = FastAPI(title="Library Management System", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router)
app.include_router(book_routes.router)
app.include_router(loan_routes.router)
app.include_router(purchase_routes.router)