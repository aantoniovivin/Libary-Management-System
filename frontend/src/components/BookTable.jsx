import { useMemo, useState } from "react";
import {
  ArrowDownAZ,
  ArrowDownUp,
  ArrowUpAZ,
  BookOpen,
  LayoutGrid,
  List,
  LoaderCircle,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { formatCurrency } from "../utils/formatCurrency";

function stockStatus(book) {
  if (book.available_copies <= 0) {
    return { label: "Out of stock", className: "pill-out" };
  }
  const threshold = Math.max(1, Math.ceil(book.total_copies * 0.2));
  if (book.available_copies <= threshold) {
    return { label: "Low stock", className: "pill-low" };
  }
  return { label: "Available", className: "pill-available" };
}

function SortHeader({ label, sortKey, sortConfig, onSort }) {
  const active = sortConfig.key === sortKey;
  const Icon = !active
    ? ArrowDownUp
    : sortConfig.direction === "asc"
      ? ArrowDownAZ
      : ArrowUpAZ;

  return (
    <button className={`sort-button ${active ? "sort-active" : ""}`} type="button" onClick={() => onSort(sortKey)}>
      {label}<Icon size={14} />
    </button>
  );
}

function BorrowControls({ book, borrowDays, onDaysChange, onBorrow, isBorrowing }) {
  const days = Number(borrowDays || 7);
  const isValid = Number.isInteger(days) && days >= 1 && days <= 60;

  return (
    <div className="borrow-controls">
      <label className="sr-only" htmlFor={`borrow-days-${book.id}`}>Borrow days for {book.title}</label>
      <input
        id={`borrow-days-${book.id}`}
        className="days-input"
        type="number"
        min="1"
        max="60"
        value={borrowDays || 7}
        onChange={(event) => onDaysChange(event.target.value)}
      />
      <button
        className="button button-primary button-small"
        type="button"
        onClick={() => onBorrow(book, days)}
        disabled={!isValid || isBorrowing}
      >
        {isBorrowing ? <LoaderCircle className="spin" size={15} /> : <BookOpen size={15} />}
        Borrow
      </button>
    </div>
  );
}

function PurchaseControls({
  book,
  quantity,
  onQuantityChange,
  onPurchase,
  isPurchasing,
  showPrice = true,
}) {
  const price = Number(book.price) || 0;
  const requestedQuantity = Number(quantity || 1);
  const canPurchase = price > 0
    && book.available_copies > 0
    && Number.isInteger(requestedQuantity)
    && requestedQuantity >= 1
    && requestedQuantity <= book.available_copies;

  return (
    <div className="purchase-controls">
      {showPrice && (
        <strong className="purchase-price">
          {price > 0 ? formatCurrency(price) : "Price not set"}
        </strong>
      )}
      {price <= 0 ? (
        <span className="status-pill pill-low">Not for sale</span>
      ) : book.available_copies <= 0 ? (
        <span className="status-pill pill-out">No copies to sell</span>
      ) : (
        <div className="purchase-action">
          <label className="sr-only" htmlFor={`purchase-quantity-${book.id}`}>
            Purchase quantity for {book.title}
          </label>
          <input
            id={`purchase-quantity-${book.id}`}
            className="days-input quantity-input"
            type="number"
            min="1"
            max={book.available_copies}
            value={quantity || 1}
            onChange={(event) => onQuantityChange(event.target.value)}
          />
          <button
            className="button button-primary button-small"
            type="button"
            disabled={!canPurchase || isPurchasing}
            onClick={() => onPurchase(book, requestedQuantity)}
          >
            {isPurchasing ? <LoaderCircle className="spin" size={14} /> : <ShoppingBag size={14} />}
            Buy
          </button>
        </div>
      )}
    </div>
  );
}

function BookActions({
  book,
  role,
  borrowDays,
  purchaseQuantity,
  onDaysChange,
  onQuantityChange,
  onBorrow,
  onPurchase,
  onEdit,
  onDelete,
  isBorrowing,
  isPurchasing,
}) {
  if (role === "admin") {
    return (
      <div className="action-group">
        <button className="button button-secondary button-small" type="button" onClick={() => onEdit(book)}>
          <Pencil size={14} /> Edit
        </button>
        <button className="button button-danger button-small" type="button" onClick={() => onDelete(book)}>
          <Trash2 size={14} /> Delete
        </button>
      </div>
    );
  }

  return (
    <div className="student-book-actions">
      {book.already_borrowed_by_me ? (
        <span className="status-pill pill-active">Borrowed by you</span>
      ) : book.available_copies <= 0 ? (
        <span className="status-pill pill-out">Out of stock</span>
      ) : (
        <BorrowControls
          book={book}
          borrowDays={borrowDays}
          onDaysChange={onDaysChange}
          onBorrow={onBorrow}
          isBorrowing={isBorrowing}
        />
      )}
      <PurchaseControls
        book={book}
        quantity={purchaseQuantity}
        onQuantityChange={onQuantityChange}
        onPurchase={onPurchase}
        isPurchasing={isPurchasing}
      />
    </div>
  );
}

function BookTable({
  books,
  categories,
  role,
  searchQuery,
  categoryFilter,
  onCategoryChange,
  onAdd,
  onEdit,
  onDelete,
  onBorrow,
}) {
  const [viewMode, setViewMode] = useState("table");
  const [statusFilter, setStatusFilter] = useState("all");
  const [borrowDays, setBorrowDays] = useState({});
  const [purchaseQuantities, setPurchaseQuantities] = useState({});
  const [borrowingId, setBorrowingId] = useState(null);
  const [purchasingId, setPurchasingId] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: "title", direction: "asc" });

  const visibleBooks = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase();
    const filtered = books.filter((book) => {
      const matchesQuery = !query
        || [book.title, book.author, book.isbn, book.category]
          .some((value) => String(value || "").toLocaleLowerCase().includes(query));
      const matchesCategory = categoryFilter === "All" || book.category === categoryFilter;
      const matchesStatus = statusFilter === "all"
        || (statusFilter === "available" && book.available_copies > 0)
        || (statusFilter === "out" && book.available_copies <= 0);
      return matchesQuery && matchesCategory && matchesStatus;
    });

    return filtered.sort((left, right) => {
      const leftValue = sortConfig.key === "status"
        ? stockStatus(left).label
        : left[sortConfig.key];
      const rightValue = sortConfig.key === "status"
        ? stockStatus(right).label
        : right[sortConfig.key];
      const comparison = typeof leftValue === "number" && typeof rightValue === "number"
        ? leftValue - rightValue
        : String(leftValue || "").localeCompare(String(rightValue || ""), undefined, { numeric: true });
      return sortConfig.direction === "asc" ? comparison : -comparison;
    });
  }, [books, categoryFilter, searchQuery, sortConfig, statusFilter]);

  const toggleSort = (key) => {
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  const handleBorrow = async (book, days) => {
    setBorrowingId(book.id);
    try {
      await onBorrow(book, days);
    } finally {
      setBorrowingId(null);
    }
  };

  const handlePurchase = async (book, quantity) => {
    setPurchasingId(book.id);
    try {
      await onPurchase(book, quantity);
    } finally {
      setPurchasingId(null);
    }
  };

  const renderActions = (book) => (
    <BookActions
      book={book}
      role={role}
      borrowDays={borrowDays[book.id]}
      purchaseQuantity={purchaseQuantities[book.id]}
      onDaysChange={(value) => setBorrowDays((current) => ({ ...current, [book.id]: value }))}
      onQuantityChange={(value) => setPurchaseQuantities((current) => ({ ...current, [book.id]: value }))}
      onBorrow={handleBorrow}
      onPurchase={handlePurchase}
      onEdit={onEdit}
      onDelete={onDelete}
      isBorrowing={borrowingId === book.id}
      isPurchasing={purchasingId === book.id}
    />
  );

  return (
    <section className="panel catalog-panel">
      <div className="section-heading catalog-heading">
        <div>
          <p className="eyebrow">COLLECTION</p>
          <h2>Book catalog</h2>
          <p className="muted">{visibleBooks.length} of {books.length} {books.length === 1 ? "title" : "titles"}</p>
        </div>
        {role === "admin" && (
          <button className="button button-primary" type="button" onClick={onAdd}>
            <Plus size={17} /> Add a book
          </button>
        )}
      </div>

      <div className="catalog-toolbar">
        <div className="catalog-filters">
          <div className="filter-pills" role="group" aria-label="Filter by availability">
            {[
              ["all", "All books"],
              ["available", "Available only"],
              ["out", "Out of stock"],
            ].map(([value, label]) => (
              <button
                className={`filter-pill ${statusFilter === value ? "filter-pill-active" : ""}`}
                key={value}
                type="button"
                aria-pressed={statusFilter === value}
                onClick={() => setStatusFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="category-filter">
            <span className="sr-only">Filter by category</span>
            <select value={categoryFilter} onChange={(event) => onCategoryChange(event.target.value)}>
              <option value="All">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="view-toggle" role="group" aria-label="Catalog view">
          <button
            className={viewMode === "table" ? "view-toggle-active" : ""}
            type="button"
            aria-label="Table view"
            aria-pressed={viewMode === "table"}
            onClick={() => setViewMode("table")}
          >
            <List size={17} />
          </button>
          <button
            className={viewMode === "grid" ? "view-toggle-active" : ""}
            type="button"
            aria-label="Card grid view"
            aria-pressed={viewMode === "grid"}
            onClick={() => setViewMode("grid")}
          >
            <LayoutGrid size={17} />
          </button>
        </div>
      </div>

      {viewMode === "table" ? (
        <div className="table-scroll">
          <table className="data-table book-table">
            <thead>
              <tr>
                <th><SortHeader label="Title" sortKey="title" sortConfig={sortConfig} onSort={toggleSort} /></th>
                <th><SortHeader label="Author" sortKey="author" sortConfig={sortConfig} onSort={toggleSort} /></th>
                <th><SortHeader label="Category" sortKey="category" sortConfig={sortConfig} onSort={toggleSort} /></th>
                <th><SortHeader label="ISBN" sortKey="isbn" sortConfig={sortConfig} onSort={toggleSort} /></th>
                <th><SortHeader label="Copies" sortKey="total_copies" sortConfig={sortConfig} onSort={toggleSort} /></th>
                <th><SortHeader label="Price" sortKey="price" sortConfig={sortConfig} onSort={toggleSort} /></th>
                <th><SortHeader label="Status" sortKey="status" sortConfig={sortConfig} onSort={toggleSort} /></th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visibleBooks.length === 0 ? (
                <tr><td className="empty-state" colSpan={8}>No books match these filters.</td></tr>
              ) : visibleBooks.map((book) => {
                const status = stockStatus(book);
                return (
                  <tr key={book.id}>
                    <td>
                      <strong className="book-title">{book.title}</strong>
                      {role === "admin" && book.active_borrowers?.length > 0 && (
                        <span className="table-subtext">With: {book.active_borrowers.join(", ")}</span>
                      )}
                    </td>
                    <td>{book.author}</td>
                    <td><span className="category-tag">{book.category}</span></td>
                    <td className="isbn-cell">{book.isbn}</td>
                    <td><strong className="copies-value">{book.available_copies} / {book.total_copies}</strong></td>
                    <td className="book-price-cell">{formatCurrency(book.price)}</td>
                    <td><span className={`status-pill ${status.className}`}>{status.label}</span></td>
                    <td>{renderActions(book)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="book-grid">
          {visibleBooks.length === 0 ? (
            <div className="empty-state grid-empty">No books match these filters.</div>
          ) : visibleBooks.map((book) => {
            const status = stockStatus(book);
            return (
              <article className="book-card" key={book.id}>
                <div className="book-card-top">
                  <span className="book-cover"><BookOpen size={24} /></span>
                  <span className={`status-pill ${status.className}`}>{status.label}</span>
                </div>
                <span className="category-tag">{book.category}</span>
                <h3>{book.title}</h3>
                <p className="book-card-author">by {book.author}</p>
                <p className="book-card-isbn">ISBN {book.isbn}</p>
                <p className="book-card-price">{formatCurrency(book.price)}</p>
                <div className="book-card-inventory">
                  <span>Copies available</span>
                  <strong>{book.available_copies} <small>/ {book.total_copies}</small></strong>
                </div>
                {role === "admin" && book.active_borrowers?.length > 0 && (
                  <p className="table-subtext">With: {book.active_borrowers.join(", ")}</p>
                )}
                <div className="book-card-actions">
                  {role === "admin" ? renderActions(book) : (
                    <>
                      {book.already_borrowed_by_me ? (
                        <span className="status-pill pill-active">Borrowed by you</span>
                      ) : book.available_copies > 0 ? (
                        <BorrowControls
                          book={book}
                          borrowDays={borrowDays[book.id]}
                          onDaysChange={(value) => setBorrowDays((current) => ({ ...current, [book.id]: value }))}
                          onBorrow={handleBorrow}
                          isBorrowing={borrowingId === book.id}
                        />
                      ) : (
                        <span className="status-pill pill-out">Out of stock</span>
                      )}
                      <PurchaseControls
                        book={book}
                        quantity={purchaseQuantities[book.id]}
                        onQuantityChange={(value) => setPurchaseQuantities((current) => ({ ...current, [book.id]: value }))}
                        onPurchase={handlePurchase}
                        isPurchasing={purchasingId === book.id}
                        showPrice={false}
                      />
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default BookTable;
