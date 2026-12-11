import { useMemo, useState } from "react";
import { ArrowDownAZ, ArrowDownUp, ArrowUpAZ, RotateCcw } from "lucide-react";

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

function getLoanStatus(record) {
  if (record.returned) return { label: "Returned", className: "pill-returned" };
  if (record.is_overdue) return { label: "Overdue", className: "pill-overdue" };
  return { label: "Active", className: "pill-active" };
}

function LoanTable({ records, role, onReturn }) {
  const [sortConfig, setSortConfig] = useState({ key: "borrowed_at", direction: "desc" });

  const sortedRecords = useMemo(() => [...records].sort((left, right) => {
    const leftValue = sortConfig.key === "status"
      ? getLoanStatus(left).label
      : left[sortConfig.key];
    const rightValue = sortConfig.key === "status"
      ? getLoanStatus(right).label
      : right[sortConfig.key];
    const comparison = typeof leftValue === "number" && typeof rightValue === "number"
      ? leftValue - rightValue
      : String(leftValue || "").localeCompare(String(rightValue || ""), undefined, { numeric: true });
    return sortConfig.direction === "asc" ? comparison : -comparison;
  }), [records, sortConfig]);

  const toggleSort = (key) => {
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  return (
    <section className="panel loans-panel">
      <div className="section-heading">
        <div>
          <p className="eyebrow">LOAN ACTIVITY</p>
          <h2>{role === "admin" ? "Loans & history" : "My borrow history"}</h2>
        </div>
        <span className="muted">{records.length} {records.length === 1 ? "record" : "records"}</span>
      </div>
      <div className="table-scroll">
        <table className="data-table loan-table">
          <thead>
            <tr>
              <th><SortHeader label="Book" sortKey="book_title" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th><SortHeader label="Borrower" sortKey="borrower_name" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th><SortHeader label="Borrowed" sortKey="borrowed_at" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th><SortHeader label="Due date" sortKey="due_date" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th><SortHeader label="Status" sortKey="status" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th><SortHeader label="Fine" sortKey="fine" sortConfig={sortConfig} onSort={toggleSort} /></th>
              {role === "admin" && <th>Action</th>}
            </tr>
          </thead>
          <tbody>
            {sortedRecords.length === 0 ? (
              <tr>
                <td className="empty-state" colSpan={role === "admin" ? 7 : 6}>
                  No loan records yet.
                </td>
              </tr>
            ) : sortedRecords.map((record) => {
              const status = getLoanStatus(record);
              return (
                <tr key={record.id}>
                  <td><strong className="book-title">{record.book_title}</strong></td>
                  <td>{record.borrower_name}</td>
                  <td>{record.borrowed_at}</td>
                  <td>{record.due_date}</td>
                  <td>
                    <span className={`status-pill ${status.className}`}>{status.label}</span>
                    {record.returned && record.returned_at && (
                      <span className="table-subtext">Returned {record.returned_at}</span>
                    )}
                  </td>
                  <td className={record.fine > 0 ? "fine-value" : ""}>₹{record.fine}</td>
                  {role === "admin" && (
                    <td>
                      {!record.returned ? (
                        <button
                          className="button button-secondary button-small"
                          type="button"
                          onClick={() => onReturn(record)}
                        >
                          <RotateCcw size={14} /> Mark returned
                        </button>
                      ) : (
                        <span className="muted">Completed</span>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default LoanTable;
