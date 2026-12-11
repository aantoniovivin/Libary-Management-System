import { Download, FileSpreadsheet, Files, RefreshCw, ShoppingBag } from "lucide-react";

function ReportsPanel({ booksCount, loansCount, purchasesCount, onExport, exportingReport }) {
  return (
    <div className="reports-content">
      <section className="page-intro">
        <div>
          <p className="eyebrow">ADMIN TOOLS</p>
          <h2>Reports & exports</h2>
          <p>Download spreadsheet-ready snapshots of your catalog, loans, and sales.</p>
        </div>
      </section>

      <section className="report-card-grid">
        <article className="panel report-card">
          <span className="report-icon report-icon-indigo"><FileSpreadsheet size={22} /></span>
          <p className="eyebrow">CATALOG</p>
          <h3>Book catalog</h3>
          <p className="report-description">
            Titles, authors, categories, ISBNs, and copy availability.
          </p>
          <div className="report-meta"><Files size={15} /> {booksCount} {booksCount === 1 ? "title" : "titles"}</div>
          <button
            className="button button-primary report-download"
            type="button"
            disabled={Boolean(exportingReport)}
            onClick={() => onExport("/export/books", "library_books.csv", "books")}
          >
            {exportingReport === "books" ? <RefreshCw className="spin" size={17} /> : <Download size={17} />}
            {exportingReport === "books" ? "Preparing..." : "Export books CSV"}
          </button>
        </article>

        <article className="panel report-card">
          <span className="report-icon report-icon-teal"><Files size={22} /></span>
          <p className="eyebrow">LOAN ACTIVITY</p>
          <h3>Borrow history</h3>
          <p className="report-description">
            Borrowers, due dates, return status, and current or paid fines.
          </p>
          <div className="report-meta"><Files size={15} /> {loansCount} {loansCount === 1 ? "record" : "records"}</div>
          <button
            className="button button-primary report-download"
            type="button"
            disabled={Boolean(exportingReport)}
            onClick={() => onExport("/export/records", "borrow_history.csv", "records")}
          >
            {exportingReport === "records" ? <RefreshCw className="spin" size={17} /> : <Download size={17} />}
            {exportingReport === "records" ? "Preparing..." : "Export borrow history"}
          </button>
        </article>

        <article className="panel report-card">
          <span className="report-icon report-icon-amber"><ShoppingBag size={22} /></span>
          <p className="eyebrow">SALES</p>
          <h3>Purchase orders</h3>
          <p className="report-description">
            Student orders, payment confirmations, and approved refunds.
          </p>
          <div className="report-meta"><Files size={15} /> {purchasesCount} {purchasesCount === 1 ? "order" : "orders"}</div>
          <button
            className="button button-primary report-download"
            type="button"
            disabled={Boolean(exportingReport)}
            onClick={() => onExport("/export/purchases", "purchase_orders.csv", "purchases")}
          >
            {exportingReport === "purchases" ? <RefreshCw className="spin" size={17} /> : <Download size={17} />}
            {exportingReport === "purchases" ? "Preparing..." : "Export purchase orders"}
          </button>
        </article>
      </section>

      <div className="report-note">
        <span><Download size={16} /></span>
        CSV files are UTF-8 encoded and ready to open in spreadsheet apps.
      </div>
    </div>
  );
}

export default ReportsPanel;
