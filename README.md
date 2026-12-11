<<<<<<< HEAD
# Libary-Management-System

=======
# Library Management System

A library workspace for managing a book catalog, student loans and returns, and book sales. The app has a React + Vite frontend and a FastAPI backend backed by SQLite by default.

## Features

- **Catalog management:** Admins can add, edit, search, and remove books, manage copy counts and sale prices, and view inventory.
- **Borrowing and returns:** Students can borrow available books and track due dates. Admins process returns; overdue loans may incur fines.
- **Book purchases:** Students can place purchase orders for priced books. Orders reserve stock while payment is pending. Payment is confirmed offline by an admin. A student can request a return after payment; an admin approves the refund offline and restores inventory after receiving the book.
- **Order and loan history:** Students see their own activity; admins can manage library-wide records and orders.
- **Reports:** Admins can download CSV exports for the catalog, borrow history, and purchase orders.
- **Authentication and roles:** Student registration and JWT-based login, with admin-only management and reporting tools.
- **Responsive interface:** Search, filters, sortable tables, book grid view, dashboard summaries, and mobile-friendly navigation.

## Technology

- Frontend: React, Vite, Axios, and Lucide icons
- Backend: FastAPI, SQLAlchemy, Pydantic, and SQLite
- Authentication: JWT bearer tokens

## Requirements

- Python 3.9 or later
- Node.js and npm

## Run locally

### 1. Configure the backend

From the repository root:

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` before the first launch. Set a private `SECRET_KEY` and configure the initial admin account:

```dotenv
SECRET_KEY=replace_with_a_long_random_secret
LIBRARY_ADMIN_USERNAME=admin
LIBRARY_ADMIN_PASSWORD=replace_with_a_unique_password
```

Use a unique admin password between 12 and 72 UTF-8 bytes. Keep `.env` private and never commit real passwords or secrets. The initial admin is created only when the database has no admin account; changing these values later does not reset an existing admin password.

Start the API from the `backend` directory:

```bash
uvicorn app.main:app --reload
```

The API runs at <http://127.0.0.1:8000>. Interactive API documentation is available at <http://127.0.0.1:8000/docs>.

### 2. Start the frontend

In another terminal, from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (usually <http://localhost:5173>). The frontend connects to the API at `http://127.0.0.1:8000`.

### 3. Sign in

- Sign in as an admin with the initial admin username and password configured in `backend/.env`.
- Students can register from the login screen, then sign in with their new account.

## Purchase and return workflow

Purchases are recorded as orders; this app does not process card or online payments.

1. An admin adds a selling price to a book.
2. A student places an order. The order is marked **Pending payment**, and the ordered copies are reserved from inventory.
3. The student pays the library offline. An admin confirms receipt of payment in the app.
4. If the student returns the book, they submit a return request in the app and bring the physical book back to the library.
5. After receiving the book and refunding the student offline, an admin approves the refund. The order is marked **Refunded**, and inventory is restored.

Students can cancel their own orders while payment is still pending; the reserved copies are returned to inventory.

## Reports

Admins can export:

- Book catalog: `/export/books`
- Borrow history: `/export/records`
- Purchase orders: `/export/purchases`

These are admin-only endpoints and are also available from the Reports view in the app.
>>>>>>> 281c508 (Update project README)
