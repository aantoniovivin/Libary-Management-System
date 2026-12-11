import csv
import io
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from app import models, schemas
from app.config import DAILY_FINE_RATE
from app.database import get_db
from app.auth import get_current_user, require_admin, require_student

router = APIRouter(tags=["Loans"])

def calculate_fine(due_date: datetime, check_time: datetime) -> int:
    if check_time > due_date:
        overdue_days = (check_time - due_date).days
        return max(1, overdue_days) * DAILY_FINE_RATE
    return 0


def _csv_text(value: str) -> str:
    if value.lstrip(" \t\r\n").startswith(("=", "+", "-", "@")):
        return f"'{value}"
    return value

@router.post("/books/{book_id}/borrow")
def borrow_book(
    book_id: int,
    req: schemas.BorrowRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(require_student),
):
    book = db.query(models.Book).filter(models.Book.id == book_id).first()
    if not book:
        raise HTTPException(status_code=404, detail="Book not found")
    if book.available_copies < 1:
        raise HTTPException(status_code=400, detail="No copies available")

    existing_borrow = db.query(models.BorrowRecord).filter(
        models.BorrowRecord.book_id == book_id,
        models.BorrowRecord.borrower_name == current_user.username,
        models.BorrowRecord.returned.is_(False),
    ).first()
    if existing_borrow:
        raise HTTPException(status_code=400, detail="You already have an active copy of this book")

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    book.available_copies -= 1
    record = models.BorrowRecord(
        book_id=book.id,
        borrower_name=current_user.username,
        borrowed_at=now,
        due_date=now + timedelta(days=req.days),
    )
    db.add(record)
    db.commit()
    return {"message": f"Book borrowed by {current_user.username}"}

@router.post(
    "/records/{record_id}/return", dependencies=[Depends(require_admin)]
)
def return_record(
    record_id: int,
    db: Session = Depends(get_db),
):
    record = db.query(models.BorrowRecord).filter(models.BorrowRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Borrow record not found")
    if record.returned:
        raise HTTPException(status_code=400, detail="Book already returned")

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    record.returned = True
    record.returned_at = now
    fine = calculate_fine(record.due_date, now)
    record.fine_amount = fine

    if record.book:
        record.book.available_copies += 1

    db.commit()
    return {"message": "Book returned successfully", "fine": fine}

@router.get("/records")
def get_borrow_records(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = db.query(models.BorrowRecord).order_by(
        models.BorrowRecord.returned.asc(), models.BorrowRecord.id.desc()
    )
    if current_user.role != "admin":
        query = query.filter(models.BorrowRecord.borrower_name == current_user.username)

    records = query.all()
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    return [
        {
            "id": r.id,
            "book_title": r.book.title if r.book else "Deleted Book",
            "borrower_name": r.borrower_name,
            "borrowed_at": r.borrowed_at.strftime("%Y-%m-%d"),
            "due_date": r.due_date.strftime("%Y-%m-%d"),
            "returned_at": r.returned_at.strftime("%Y-%m-%d") if r.returned_at else "Active",
            "returned": r.returned,
            "is_overdue": (not r.returned) and (now > r.due_date),
            "fine": r.fine_amount if r.returned else calculate_fine(r.due_date, now),
        }
        for r in records
    ]


@router.get("/export/books", dependencies=[Depends(require_admin)])
def export_books_csv(db: Session = Depends(get_db)):
    books = db.query(models.Book).order_by(models.Book.id).all()
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(
        [
            "ID",
            "Title",
            "Author",
            "ISBN",
            "Category",
            "Total Copies",
            "Available Copies",
            "Price (INR)",
        ]
    )

    for book in books:
        writer.writerow(
            [
                book.id,
                _csv_text(book.title),
                _csv_text(book.author),
                _csv_text(book.isbn),
                _csv_text(book.category),
                book.total_copies,
                book.available_copies,
                book.price,
            ]
        )

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="library_books.csv"'},
    )


@router.get("/export/records", dependencies=[Depends(require_admin)])
def export_records_csv(db: Session = Depends(get_db)):
    records = (
        db.query(models.BorrowRecord)
        .order_by(models.BorrowRecord.id.desc())
        .all()
    )
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(
        [
            "Record ID",
            "Book Title",
            "Borrower",
            "Borrowed Date",
            "Due Date",
            "Returned Date",
            "Fine (INR)",
        ]
    )

    for record in records:
        fine = (
            record.fine_amount
            if record.returned
            else calculate_fine(record.due_date, now)
        )
        writer.writerow(
            [
                record.id,
                _csv_text(record.book.title if record.book else "Deleted Book"),
                _csv_text(record.borrower_name),
                record.borrowed_at.strftime("%Y-%m-%d"),
                record.due_date.strftime("%Y-%m-%d"),
                (
                    record.returned_at.strftime("%Y-%m-%d")
                    if record.returned_at
                    else "Active"
                ),
                fine,
            ]
        )

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="borrow_history.csv"'},
    )