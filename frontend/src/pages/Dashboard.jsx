import { useCallback, useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import api from "../api/axiosClient";
import AddBookForm from "../components/AddBookForm";
import BookTable from "../components/BookTable";
import ConfirmDialog from "../components/ConfirmDialog";
import LoanTable from "../components/LoanTable";
import Navbar from "../components/Navbar";
import OverviewPanel from "../components/OverviewPanel";
import PurchasesTable from "../components/PurchasesTable";
import ReportsPanel from "../components/ReportsPanel";
import Sidebar from "../components/Sidebar";
import StatsCards from "../components/StatsCards";
import ToastViewport from "../components/ToastViewport";
import { formatCurrency } from "../utils/formatCurrency";

async function requestDashboardData(searchQuery = "", categoryFilter = "All") {
  const [booksResponse, recordsResponse, statsResponse, purchasesResponse] = await Promise.all([
    api.get("/books", {
      params: {
        search: searchQuery || undefined,
        category: categoryFilter !== "All" ? categoryFilter : undefined,
      },
    }),
    api.get("/records"),
    api.get("/stats"),
    api.get("/purchases"),
  ]);
  return {
    books: booksResponse.data,
    records: recordsResponse.data,
    stats: statsResponse.data,
    purchases: purchasesResponse.data,
  };
}

function Dashboard({ username, role, onLogout }) {
  const [books, setBooks] = useState([]);
  const [records, setRecords] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [stats, setStats] = useState({ total: 0, available: 0, borrowed: 0, overdue: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [activeView, setActiveView] = useState("overview");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [exportingReport, setExportingReport] = useState(null);
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((title, type = "success", message = "") => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setToasts((current) => [...current, { id, title, type, message }]);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const handleRequestError = useCallback((error, fallback) => {
    if (error.response?.status === 401) {
      onLogout();
      return;
    }
    notify(
      "Something went wrong",
      "error",
      error.response?.data?.detail || fallback,
    );
  }, [notify, onLogout]);

  const fetchBooks = useCallback(async (query, category) => {
    try {
      const response = await api.get("/books", {
        params: {
          search: query || undefined,
          category: category !== "All" ? category : undefined,
        },
      });
      setBooks(response.data);
      setLoadError("");
    } catch (error) {
      handleRequestError(error, "Could not load books.");
    }
  }, [handleRequestError]);

  useEffect(() => {
    let active = true;
    requestDashboardData()
      .then((data) => {
        if (!active) return;
        setBooks(data.books);
        setRecords(data.records);
        setStats(data.stats);
        setPurchases(data.purchases);
        setLoadError("");
      })
      .catch((error) => {
        if (!active) return;
        if (error.response?.status === 401) onLogout();
        else setLoadError(error.response?.data?.detail || "Could not load library data.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [onLogout]);

  const refreshData = useCallback(async () => {
    try {
      const data = await requestDashboardData(searchQuery, selectedCategory);
      setBooks(data.books);
      setRecords(data.records);
      setStats(data.stats);
      setPurchases(data.purchases);
      setLoadError("");
      return true;
    } catch (error) {
      if (error.response?.status === 401) onLogout();
      else setLoadError(error.response?.data?.detail || "Could not refresh library data.");
      return false;
    }
  }, [onLogout, searchQuery, selectedCategory]);

  const navigate = (view) => {
    setActiveView(view);
    setIsSidebarOpen(false);
  };

  const handlePurchase = async (book, quantity) => {
    try {
      const response = await api.post("/purchases", {
        book_id: book.id,
        quantity,
      });
      notify(
        "Order placed",
        "success",
        `${quantity} × ${book.title}. Bring ${formatCurrency(response.data.total_amount)} to the library desk for payment.`,
      );
      await refreshData();
    } catch (error) {
      handleRequestError(error, "Could not place this purchase order.");
    }
  };

  const askPurchaseAction = (order, action) => {
    const actions = {
      cancel: {
        title: "Cancel this purchase order?",
        description: `Cancel order #${order.id} for “${order.book_title}”? Its reserved copies will return to inventory.`,
        confirmLabel: "Cancel order",
        endpoint: `/purchases/${order.id}/cancel`,
        successTitle: "Order cancelled",
        successMessage: "Reserved copies are back in inventory.",
      },
      "confirm-payment": {
        title: "Confirm offline payment?",
        description: `Confirm that you received ${formatCurrency(order.total_amount)} for order #${order.id}.`,
        confirmLabel: "Confirm payment",
        endpoint: `/purchases/${order.id}/payment-confirmation`,
        successTitle: "Payment confirmed",
        successMessage: `Order #${order.id} is now marked paid.`,
      },
      "request-return": {
        title: "Request a return?",
        description: `Submit a return request for “${order.book_title}”. Staff must receive the book before approving the offline refund.`,
        confirmLabel: "Request return",
        endpoint: `/purchases/${order.id}/return-request`,
        successTitle: "Return requested",
        successMessage: "The library team will review your request.",
      },
      "approve-refund": {
        title: "Approve this return and refund?",
        description: `Confirm that “${order.book_title}” was returned and that ${formatCurrency(order.total_amount)} will be refunded offline. Inventory is restored after approval.`,
        confirmLabel: "Approve refund",
        endpoint: `/purchases/${order.id}/refund`,
        successTitle: "Refund approved",
        successMessage: `Order #${order.id} is refunded and stock is restored.`,
      },
    };
    const selectedAction = actions[action];
    if (!selectedAction) return;

    setConfirmation({
      ...selectedAction,
      run: async () => {
        await api.post(selectedAction.endpoint);
        await refreshData();
        notify(selectedAction.successTitle, "success", selectedAction.successMessage);
      },
    });
  };

  const handleQuickSearch = (value) => {
    setSearchQuery(value);
    if (value.trim()) setActiveView("catalog");
    fetchBooks(value, selectedCategory);
  };

  const handleCategoryChange = (value) => {
    setSelectedCategory(value);
    fetchBooks(searchQuery, value);
  };

  const openAddBook = () => {
    setEditingBook(null);
    setIsEditorOpen(true);
  };

  const openEditBook = (book) => {
    setEditingBook(book);
    setIsEditorOpen(true);
  };

  const closeBookEditor = () => {
    setIsEditorOpen(false);
    setEditingBook(null);
  };

  const handleBookSaved = async (message) => {
    closeBookEditor();
    await refreshData();
    notify(message);
  };

  const handleBorrow = async (book, days) => {
    try {
      await api.post(`/books/${book.id}/borrow`, { days });
      notify("Book borrowed", "success", `${book.title} is now on your loans list.`);
      await refreshData();
    } catch (error) {
      handleRequestError(error, "Could not borrow this book.");
    }
  };

  const askDeleteBook = (book) => {
    setConfirmation({
      title: "Delete this book?",
      description: `“${book.title}” and its associated loan records will be removed.`,
      confirmLabel: "Delete book",
      run: async () => {
        await api.delete(`/books/${book.id}`);
        await refreshData();
        notify("Book deleted", "success", `${book.title} was removed from the catalog.`);
      },
    });
  };

  const askReturnLoan = (record) => {
    setConfirmation({
      title: "Mark this loan as returned?",
      description: `Confirm that “${record.book_title}” has been returned by ${record.borrower_name}.`,
      confirmLabel: "Mark returned",
      run: async () => {
        const response = await api.post(`/records/${record.id}/return`);
        await refreshData();
        notify(
          "Book returned",
          "success",
          response.data.fine > 0 ? `Overdue fine: ₹${response.data.fine}` : "The loan record has been updated.",
        );
      },
    });
  };

  const confirmAction = async () => {
    if (!confirmation) return;
    setIsConfirming(true);
    try {
      await confirmation.run();
      setConfirmation(null);
    } catch (error) {
      handleRequestError(error, "Could not complete this action.");
    } finally {
      setIsConfirming(false);
    }
  };

  const handleExport = async (endpoint, filename, report) => {
    setExportingReport(report);
    try {
      const response = await api.get(endpoint, { responseType: "blob" });
      const blob = response.data instanceof Blob
        ? response.data
        : new Blob([response.data], { type: "text/csv;charset=utf-8" });
      const objectUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 1000);
      notify("CSV downloaded", "success", filename);
    } catch (error) {
      handleRequestError(error, "Could not export this report.");
    } finally {
      setExportingReport(null);
    }
  };

  return (
    <div className="app-layout">
      <Sidebar
        activeView={activeView}
        role={role}
        isOpen={isSidebarOpen}
        onNavigate={navigate}
        onClose={() => setIsSidebarOpen(false)}
      />
      <main className="app-main">
        <Navbar
          username={username}
          role={role}
          activeView={activeView}
          search={searchQuery}
          onSearchChange={handleQuickSearch}
          onToggleSidebar={() => setIsSidebarOpen(true)}
          onLogout={onLogout}
        />
        <div className="page-content">
          {loadError && <p className="form-message page-error" role="alert">{loadError}</p>}
          {activeView === "overview" && (
            <>
              <StatsCards stats={stats} recordCount={records.length} />
              {isLoading ? (
                <div className="loading-panel"><LoaderCircle className="spin" size={20} /> Loading your library...</div>
              ) : (
                <OverviewPanel
                  books={books}
                  records={records}
                  stats={stats}
                  role={role}
                  onNavigate={navigate}
                />
              )}
            </>
          )}
          {activeView === "catalog" && (
            <BookTable
              books={books}
              categories={["General", "Programming", "Science", "Fiction", "History", "Business"]}
              role={role}
              searchQuery={searchQuery}
              categoryFilter={selectedCategory}
              onCategoryChange={handleCategoryChange}
              onAdd={openAddBook}
              onEdit={openEditBook}
              onDelete={askDeleteBook}
              onBorrow={handleBorrow}
              onPurchase={handlePurchase}
            />
          )}
          {activeView === "loans" && (
            <LoanTable records={records} role={role} onReturn={askReturnLoan} />
          )}
          {activeView === "purchases" && (
            <PurchasesTable
              purchases={purchases}
              role={role}
              onAction={askPurchaseAction}
            />
          )}
          {activeView === "reports" && role === "admin" && (
            <ReportsPanel
              booksCount={books.length}
              loansCount={records.length}
              purchasesCount={purchases.length}
              onExport={handleExport}
              exportingReport={exportingReport}
            />
          )}
          {activeView !== "overview" && activeView !== "catalog" && activeView !== "loans" && activeView !== "purchases" && activeView !== "reports" && (
            <div className="panel empty-state">This workspace view is unavailable.</div>
          )}
        </div>
      </main>

      {isEditorOpen && (
        <AddBookForm
          key={editingBook?.id || "new"}
          categories={["General", "Programming", "Science", "Fiction", "History", "Business"]}
          book={editingBook}
          onClose={closeBookEditor}
          onSaved={handleBookSaved}
        />
      )}
      {confirmation && (
        <ConfirmDialog
          title={confirmation.title}
          description={confirmation.description}
          confirmLabel={confirmation.confirmLabel}
          isWorking={isConfirming}
          onClose={() => setConfirmation(null)}
          onConfirm={confirmAction}
        />
      )}
      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default Dashboard;
