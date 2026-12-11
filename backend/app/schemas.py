from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, Field

class AuthRequest(BaseModel):
    username: str
    password: str

class BookCreate(BaseModel):
    title: str
    author: str
    isbn: str
    category: str = "General"
    total_copies: int = Field(default=1, ge=1)
    price: Decimal = Field(
        default=Decimal("0.00"),
        ge=Decimal("0.00"),
        max_digits=10,
        decimal_places=2,
    )

class BookUpdate(BaseModel):
    title: str = Field(min_length=1)
    author: str = Field(min_length=1)
    isbn: str = Field(min_length=1)
    category: str = Field(min_length=1)
    total_copies: int = Field(ge=1)
    price: Optional[Decimal] = Field(
        default=None,
        ge=Decimal("0.00"),
        max_digits=10,
        decimal_places=2,
    )

class BorrowRequest(BaseModel):
    days: int = 7


class PurchaseCreate(BaseModel):
    book_id: int = Field(ge=1)
    quantity: int = Field(ge=1)