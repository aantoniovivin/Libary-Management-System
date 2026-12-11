from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import List, Optional

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String, unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String, nullable=False)
    role: Mapped[str] = mapped_column(String, default="student")

class Book(Base):
    __tablename__ = "books"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    author: Mapped[str] = mapped_column(String, nullable=False)
    isbn: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    category: Mapped[str] = mapped_column(String, default="General")
    total_copies: Mapped[int] = mapped_column(Integer, default=1)
    available_copies: Mapped[int] = mapped_column(Integer, default=1)
    price: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), nullable=False
    )

    records: Mapped[List["BorrowRecord"]] = relationship(
        back_populates="book", cascade="all, delete-orphan"
    )

class BorrowRecord(Base):
    __tablename__ = "borrow_records"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    book_id: Mapped[Optional[int]] = mapped_column(ForeignKey("books.id"))
    borrower_name: Mapped[str] = mapped_column(String, nullable=False)
    borrowed_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    due_date: Mapped[datetime] = mapped_column(
        DateTime, default=lambda: utc_now() + timedelta(days=7)
    )
    returned_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    returned: Mapped[bool] = mapped_column(Boolean, default=False)
    fine_amount: Mapped[int] = mapped_column(Integer, default=0)

    book: Mapped[Optional["Book"]] = relationship(back_populates="records")


class PurchaseOrder(Base):
    __tablename__ = "purchase_orders"
    __table_args__ = (
        CheckConstraint("quantity >= 1", name="ck_purchase_orders_quantity_positive"),
    )

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    buyer_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    buyer_name: Mapped[str] = mapped_column(String, nullable=False)
    book_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("books.id", ondelete="SET NULL"), nullable=True
    )
    book_title: Mapped[str] = mapped_column(String, nullable=False)
    isbn: Mapped[str] = mapped_column(String, nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    total_amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    status: Mapped[str] = mapped_column(String, default="pending_payment", nullable=False)
    ordered_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now)
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    payment_confirmed_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    return_requested_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime, nullable=True
    )
    refunded_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    refund_approved_by: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    cancelled_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)