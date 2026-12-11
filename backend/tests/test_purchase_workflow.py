import unittest
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import models, schemas
from app.routers.purchase_routes import (
    approve_purchase_refund,
    cancel_purchase,
    confirm_payment,
    create_purchase,
    get_purchases,
    request_purchase_return,
)


class PurchaseWorkflowTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine(
            "sqlite://",
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        models.Base.metadata.create_all(bind=self.engine)
        self.session_factory = sessionmaker(bind=self.engine)
        self.db = self.session_factory()
        self.student = models.User(
            username="student",
            password_hash="unused",
            role="student",
        )
        self.other_student = models.User(
            username="other",
            password_hash="unused",
            role="student",
        )
        self.admin = models.User(
            username="admin",
            password_hash="unused",
            role="admin",
        )
        self.db.add_all([self.student, self.other_student, self.admin])
        self.db.flush()
        self.book = models.Book(
            title="Practical Library Systems",
            author="A. Writer",
            isbn="TEST-ISBN-1",
            category="Programming",
            total_copies=4,
            available_copies=3,
            price=Decimal("12.50"),
        )
        self.db.add(self.book)
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_purchase_reserves_stock_and_records_price_snapshot(self):
        order = create_purchase(
            schemas.PurchaseCreate(book_id=self.book.id, quantity=2),
            self.db,
            self.student,
        )

        self.db.refresh(self.book)
        self.assertEqual(order["status"], "pending_payment")
        self.assertEqual(order["unit_price"], Decimal("12.50"))
        self.assertEqual(order["total_amount"], Decimal("25.00"))
        self.assertEqual(self.book.total_copies, 2)
        self.assertEqual(self.book.available_copies, 1)

    def test_offline_payment_and_approved_refund_restore_sold_stock(self):
        order = create_purchase(
            schemas.PurchaseCreate(book_id=self.book.id, quantity=1),
            self.db,
            self.student,
        )
        paid = confirm_payment(order["id"], self.db, self.admin)
        requested = request_purchase_return(order["id"], self.db, self.student)
        refunded = approve_purchase_refund(order["id"], self.db, self.admin)

        self.db.refresh(self.book)
        self.assertEqual(paid["status"], "paid")
        self.assertEqual(paid["payment_confirmed_by"], "admin")
        self.assertEqual(requested["status"], "return_requested")
        self.assertEqual(refunded["status"], "refunded")
        self.assertEqual(refunded["refund_approved_by"], "admin")
        self.assertEqual(self.book.total_copies, 4)
        self.assertEqual(self.book.available_copies, 3)

        with self.assertRaises(HTTPException) as error:
            approve_purchase_refund(order["id"], self.db, self.admin)
        self.assertEqual(error.exception.status_code, 409)

    def test_cancelling_unpaid_order_releases_reserved_inventory(self):
        order = create_purchase(
            schemas.PurchaseCreate(book_id=self.book.id, quantity=2),
            self.db,
            self.student,
        )

        cancelled = cancel_purchase(order["id"], self.db, self.student)
        self.db.refresh(self.book)

        self.assertEqual(cancelled["status"], "cancelled")
        self.assertEqual(self.book.total_copies, 4)
        self.assertEqual(self.book.available_copies, 3)
        with self.assertRaises(HTTPException) as error:
            confirm_payment(order["id"], self.db, self.admin)
        self.assertEqual(error.exception.status_code, 409)

    def test_purchase_cannot_oversell_and_zero_price_books_are_not_sellable(self):
        with self.assertRaises(HTTPException) as error:
            create_purchase(
                schemas.PurchaseCreate(book_id=self.book.id, quantity=4),
                self.db,
                self.student,
            )
        self.assertEqual(error.exception.status_code, 400)

        self.book.price = Decimal("0.00")
        self.db.commit()
        with self.assertRaises(HTTPException) as error:
            create_purchase(
                schemas.PurchaseCreate(book_id=self.book.id, quantity=1),
                self.db,
                self.student,
            )
        self.assertEqual(error.exception.status_code, 409)

        self.db.refresh(self.book)
        self.assertEqual(self.book.total_copies, 4)
        self.assertEqual(self.book.available_copies, 3)
        self.assertEqual(self.db.query(models.PurchaseOrder).count(), 0)

    def test_students_only_see_their_orders_and_admins_see_all_orders(self):
        create_purchase(
            schemas.PurchaseCreate(book_id=self.book.id, quantity=1),
            self.db,
            self.student,
        )
        second_book = models.Book(
            title="Another Book",
            author="B. Writer",
            isbn="TEST-ISBN-2",
            category="General",
            total_copies=2,
            available_copies=2,
            price=Decimal("8.00"),
        )
        self.db.add(second_book)
        self.db.commit()
        create_purchase(
            schemas.PurchaseCreate(book_id=second_book.id, quantity=1),
            self.db,
            self.other_student,
        )

        self.assertEqual(len(get_purchases(self.db, self.student)), 1)
        self.assertEqual(len(get_purchases(self.db, self.admin)), 2)


if __name__ == "__main__":
    unittest.main()
