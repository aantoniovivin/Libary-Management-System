from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from sqlalchemy.exc import IntegrityError
from app import models, schemas
from app.database import get_db
from app.auth import get_current_user, require_admin

router = APIRouter(tags=["Books"])

@router.get("/stats", dependencies=[Depends(get_current_user)])
def get_stats(db: Session = Depends(get_db)):
    total_copies = db.query(func.sum(models.Book.total_copies)).scalar() or 0
    available_copies = db.query(func.sum(models.Book.available_copies)).scalar() or 0
    borrowed_copies = total_copies - available_copies

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    active_records = db.query(models.BorrowRecord).filter(models.BorrowRecord.returned.is_(False)).all()
    overdue_count = sum(1 for r in active_records if r.due_date < now)

    return {
        "total": total_copies,
        "available": available_copies,
        "borrowed": borrowed_copies,
        "overdue": overdue_count,
    }

@router.get("/books")
def get_books(
    search: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = db.query(models.Book)
    if category and category != "All":
        query = query.filter(models.Book.category == category)
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            or_(
                models.Book.title.ilike(pattern),
                models.Book.author.ilike(pattern),
                models.Book.isbn.ilike(pattern),
            )
        )
    books = query.all()

    result = []
    for book in books:
        active_borrowers = [r.borrower_name for r in book.records if not r.returned]
        result.append({
            "id": book.id,
            "title": book.title,
            "author": book.author,
            "isbn": book.isbn,
            "category": book.category,
            "total_copies": book.total_copies,
            "available_copies": book.available_copies,
            "price": book.price,
            "active_borrowers": (
                active_borrowers if current_user.role == "admin" else []
            ),
            "already_borrowed_by_me": current_user.username in active_borrowers,
        })
    return result

@router.post("/books", dependencies=[Depends(require_admin)])
def add_book(
    book: schemas.BookCreate,
    db: Session = Depends(get_db),
):
    if book.total_copies < 1:
        raise HTTPException(status_code=400, detail="Copies must be at least 1")
    existing = db.query(models.Book).filter(models.Book.isbn == book.isbn).first()
    if existing:
        raise HTTPException(status_code=400, detail="ISBN already exists")

    db_book = models.Book(
        title=book.title,
        author=book.author,
        isbn=book.isbn,
        category=book.category,
        total_copies=book.total_copies,
        available_copies=book.total_copies,
        price=book.price,
    )
    db.add(db_book)
    db.commit()
    db.refresh(db_book)
    return db_book

@router.delete("/books/{book_id}", dependencies=[Depends(require_admin)])
def delete_book(
    book_id: int,
    db: Session = Depends(get_db),
):
    book = db.query(models.Book).filter(models.Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    db.delete(book)
    db.commit()
    return {"message": "Book deleted"}


@router.put("/books/{book_id}", dependencies=[Depends(require_admin)])
def update_book(
    book_id: int,
    updated: schemas.BookUpdate,
    db: Session = Depends(get_db),
):
    book = db.query(models.Book).filter(models.Book.id == book_id).first()
    if book is None:
        raise HTTPException(status_code=404, detail="Book not found")

    borrowed_count = max(0, book.total_copies - book.available_copies)
    if updated.total_copies < borrowed_count:
        raise HTTPException(
            status_code=400,
            detail=(
                "Total copies cannot be lower than the number currently borrowed "
                f"({borrowed_count})"
            ),
        )

    duplicate_isbn = (
        db.query(models.Book)
        .filter(models.Book.isbn == updated.isbn, models.Book.id != book_id)
        .first()
    )
    if duplicate_isbn is not None:
        raise HTTPException(
            status_code=409, detail="Another book already uses this ISBN"
        )

    book.title = updated.title
    book.author = updated.author
    book.isbn = updated.isbn
    book.category = updated.category
    book.total_copies = updated.total_copies
    book.available_copies = updated.total_copies - borrowed_count
    if updated.price is not None:
        book.price = updated.price

    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="Another book already uses this ISBN"
        ) from error

    db.refresh(book)
    return book