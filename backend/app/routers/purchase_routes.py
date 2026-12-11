import csv
import io
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app import models, schemas
from app.auth import get_current_user, require_admin, require_student
from app.database import get_db

router = APIRouter(tags=["Purchases"])


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _serialize_order(order: models.PurchaseOrder) -> dict:
    return {
        "id": order.id,
        "buyer_name": order.buyer_name,
        "book_id": order.book_id,
        "book_title": order.book_title,
        "isbn": order.isbn,
        "quantity": order.quantity,
        "unit_price": order.unit_price,
        "total_amount": order.total_amount,
        "status": order.status,
        "ordered_at": order.ordered_at.isoformat(),
        "paid_at": order.paid_at.isoformat() if order.paid_at else None,
        "payment_confirmed_by": order.payment_confirmed_by,
        "return_requested_at": (
            order.return_requested_at.isoformat()
            if order.return_requested_at
            else None
        ),
        "refunded_at": order.refunded_at.isoformat() if order.refunded_at else None,
        "refund_approved_by": order.refund_approved_by,
        "cancelled_at": order.cancelled_at.isoformat() if order.cancelled_at else None,
    }


def _find_order(db: Session, order_id: int) -> models.PurchaseOrder:
    order = (
        db.query(models.PurchaseOrder)
        .filter(models.PurchaseOrder.id == order_id)
        .first()
    )
    if order is None:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    return order


def _restore_inventory(db: Session, order: models.PurchaseOrder) -> None:
    if order.book_id is None:
        return
    db.query(models.Book).filter(models.Book.id == order.book_id).update(
        {
            models.Book.total_copies: models.Book.total_copies + order.quantity,
            models.Book.available_copies: (
                models.Book.available_copies + order.quantity
            ),
        },
        synchronize_session=False,
    )


def _csv_text(value: str) -> str:
    if value.lstrip(" \t\r\n").startswith(("=", "+", "-", "@")):
        return f"'{value}"
    return value


@router.post("/purchases")
def create_purchase(
    request: schemas.PurchaseCreate,
    db: Session = Depends(get_db),
    student: models.User = Depends(require_student),
):
    book = (
        db.query(models.Book)
        .filter(models.Book.id == request.book_id)
        .with_for_update()
        .first()
    )
    if book is None:
        raise HTTPException(status_code=404, detail="Book not found")
    if book.price <= Decimal("0.00"):
        raise HTTPException(
            status_code=409,
            detail="This book is not available for purchase until an admin sets its price",
        )
    if book.available_copies < request.quantity:
        raise HTTPException(status_code=400, detail="Not enough copies available")

    updated_count = (
        db.query(models.Book)
        .filter(
            models.Book.id == request.book_id,
            models.Book.available_copies >= request.quantity,
            models.Book.total_copies >= request.quantity,
        )
        .update(
            {
                models.Book.available_copies: (
                    models.Book.available_copies - request.quantity
                ),
                models.Book.total_copies: models.Book.total_copies - request.quantity,
            },
            synchronize_session=False,
        )
    )
    if updated_count != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="Book inventory has changed")

    order = models.PurchaseOrder(
        buyer_id=student.id,
        buyer_name=student.username,
        book_id=book.id,
        book_title=book.title,
        isbn=book.isbn,
        quantity=request.quantity,
        unit_price=book.price,
        total_amount=book.price * request.quantity,
        status="pending_payment",
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return _serialize_order(order)


@router.get("/purchases")
def get_purchases(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    query = db.query(models.PurchaseOrder)
    if current_user.role != "admin":
        query = query.filter(models.PurchaseOrder.buyer_id == current_user.id)
    orders = query.order_by(
        models.PurchaseOrder.ordered_at.desc(),
        models.PurchaseOrder.id.desc(),
    ).all()
    return [_serialize_order(order) for order in orders]


@router.post("/purchases/{order_id}/payment-confirmation")
def confirm_payment(
    order_id: int,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_admin),
):
    order = _find_order(db, order_id)
    if order.status != "pending_payment":
        raise HTTPException(
            status_code=409,
            detail="Only orders awaiting payment can be marked paid",
        )

    updated_count = (
        db.query(models.PurchaseOrder)
        .filter(
            models.PurchaseOrder.id == order_id,
            models.PurchaseOrder.status == "pending_payment",
        )
        .update(
            {
                models.PurchaseOrder.status: "paid",
                models.PurchaseOrder.paid_at: _now(),
                models.PurchaseOrder.payment_confirmed_by: admin.username,
            },
            synchronize_session=False,
        )
    )
    if updated_count != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="Purchase order has changed")
    db.commit()
    db.refresh(order)
    return _serialize_order(order)


@router.post("/purchases/{order_id}/return-request")
def request_purchase_return(
    order_id: int,
    db: Session = Depends(get_db),
    student: models.User = Depends(require_student),
):
    order = _find_order(db, order_id)
    if order.buyer_id != student.id:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    if order.status != "paid":
        raise HTTPException(
            status_code=409,
            detail="Only paid orders can be submitted for a return",
        )

    updated_count = (
        db.query(models.PurchaseOrder)
        .filter(
            models.PurchaseOrder.id == order_id,
            models.PurchaseOrder.buyer_id == student.id,
            models.PurchaseOrder.status == "paid",
        )
        .update(
            {
                models.PurchaseOrder.status: "return_requested",
                models.PurchaseOrder.return_requested_at: _now(),
            },
            synchronize_session=False,
        )
    )
    if updated_count != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="Purchase order has changed")
    db.commit()
    db.refresh(order)
    return _serialize_order(order)


@router.post("/purchases/{order_id}/refund")
def approve_purchase_refund(
    order_id: int,
    db: Session = Depends(get_db),
    admin: models.User = Depends(require_admin),
):
    order = _find_order(db, order_id)
    if order.status != "return_requested":
        raise HTTPException(
            status_code=409,
            detail="This order has no pending return request",
        )

    updated_count = (
        db.query(models.PurchaseOrder)
        .filter(
            models.PurchaseOrder.id == order_id,
            models.PurchaseOrder.status == "return_requested",
        )
        .update(
            {
                models.PurchaseOrder.status: "refunded",
                models.PurchaseOrder.refunded_at: _now(),
                models.PurchaseOrder.refund_approved_by: admin.username,
            },
            synchronize_session=False,
        )
    )
    if updated_count != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="Purchase order has changed")
    _restore_inventory(db, order)
    db.commit()
    db.refresh(order)
    return _serialize_order(order)


@router.post("/purchases/{order_id}/cancel")
def cancel_purchase(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    order = _find_order(db, order_id)
    if (
        current_user.role != "admin"
        and order.buyer_id != current_user.id
    ):
        raise HTTPException(status_code=404, detail="Purchase order not found")
    if order.status != "pending_payment":
        raise HTTPException(
            status_code=409,
            detail="Only orders awaiting payment can be cancelled",
        )

    updated_count = (
        db.query(models.PurchaseOrder)
        .filter(
            models.PurchaseOrder.id == order_id,
            models.PurchaseOrder.status == "pending_payment",
        )
        .update(
            {
                models.PurchaseOrder.status: "cancelled",
                models.PurchaseOrder.cancelled_at: _now(),
            },
            synchronize_session=False,
        )
    )
    if updated_count != 1:
        db.rollback()
        raise HTTPException(status_code=409, detail="Purchase order has changed")
    _restore_inventory(db, order)
    db.commit()
    db.refresh(order)
    return _serialize_order(order)


@router.get("/export/purchases", dependencies=[Depends(require_admin)])
def export_purchases_csv(db: Session = Depends(get_db)):
    orders = (
        db.query(models.PurchaseOrder)
        .order_by(models.PurchaseOrder.ordered_at.desc())
        .all()
    )
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(
        [
            "Order ID",
            "Student",
            "Book",
            "ISBN",
            "Quantity",
            "Unit Price (INR)",
            "Total (INR)",
            "Status",
            "Ordered At",
            "Paid At",
            "Refunded At",
        ]
    )
    for order in orders:
        writer.writerow(
            [
                order.id,
                _csv_text(order.buyer_name),
                _csv_text(order.book_title),
                _csv_text(order.isbn),
                order.quantity,
                order.unit_price,
                order.total_amount,
                order.status,
                order.ordered_at.isoformat(),
                order.paid_at.isoformat() if order.paid_at else "",
                order.refunded_at.isoformat() if order.refunded_at else "",
            ]
        )

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="purchase_orders.csv"'},
    )
