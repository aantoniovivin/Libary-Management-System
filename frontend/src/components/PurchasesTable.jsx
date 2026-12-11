import { useMemo, useState } from "react";
import {
  ArrowDownAZ,
  ArrowDownUp,
  ArrowUpAZ,
  Banknote,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import { formatCurrency } from "../utils/formatCurrency";

const ORDER_STATUSES = {
  pending_payment: { label: "Awaiting payment", className: "pill-low" },
  paid: { label: "Paid", className: "pill-available" },
  return_requested: { label: "Return requested", className: "pill-overdue" },
  refunded: { label: "Refunded", className: "pill-returned" },
  cancelled: { label: "Cancelled", className: "pill-out" },
};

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

function formatOrderDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function PurchasesTable({ purchases, role, onAction }) {
  const [sortConfig, setSortConfig] = useState({ key: "ordered_at", direction: "desc" });

  const sortedPurchases = useMemo(() => [...purchases].sort((left, right) => {
    const leftValue = left[sortConfig.key];
    const rightValue = right[sortConfig.key];
    const comparison = typeof leftValue === "number" && typeof rightValue === "number"
      ? leftValue - rightValue
      : String(leftValue || "").localeCompare(String(rightValue || ""), undefined, { numeric: true });
    return sortConfig.direction === "asc" ? comparison : -comparison;
  }), [purchases, sortConfig]);

  const toggleSort = (key) => {
    setSortConfig((current) => ({
      key,
      direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  return (
    <section className="panel purchases-panel">
      <div className="section-heading purchases-heading">
        <div>
          <p className="eyebrow">{role === "admin" ? "SALES DESK" : "YOUR ORDERS"}</p>
          <h2>{role === "admin" ? "Sales & orders" : "My purchases"}</h2>
          <p className="muted">
            {role === "admin"
              ? "Confirm offline payments and review book return requests."
              : "Track payment confirmation and request a return for paid purchases."}
          </p>
        </div>
        <span className="purchase-order-count">
          <ShoppingBag size={15} /> {purchases.length}
        </span>
      </div>

      <div className="offline-payment-note">
        <Banknote size={17} />
        <span>
          {role === "admin"
            ? "Payments and refunds happen offline. Update order status here after handling payment in person."
            : "After placing an order, bring payment to the library desk. Staff will confirm it here."}
        </span>
      </div>

      <div className="table-scroll">
        <table className="data-table purchase-table">
          <thead>
            <tr>
              <th><SortHeader label="Book" sortKey="book_title" sortConfig={sortConfig} onSort={toggleSort} /></th>
              {role === "admin" && (
                <th><SortHeader label="Student" sortKey="buyer_name" sortConfig={sortConfig} onSort={toggleSort} /></th>
              )}
              <th><SortHeader label="Qty" sortKey="quantity" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th><SortHeader label="Unit price" sortKey="unit_price" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th><SortHeader label="Total" sortKey="total_amount" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th><SortHeader label="Ordered" sortKey="ordered_at" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th><SortHeader label="Status" sortKey="status" sortConfig={sortConfig} onSort={toggleSort} /></th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {sortedPurchases.length === 0 ? (
              <tr>
                <td className="empty-state" colSpan={role === "admin" ? 8 : 7}>
                  {role === "admin" ? "No purchase orders yet." : "You have not purchased any books yet."}
                </td>
              </tr>
            ) : sortedPurchases.map((order) => {
              const status = ORDER_STATUSES[order.status] || {
                label: order.status,
                className: "pill-out",
              };

              return (
                <tr key={order.id}>
                  <td>
                    <strong className="book-title">{order.book_title}</strong>
                    <span className="table-subtext">Order #{order.id} · ISBN {order.isbn}</span>
                  </td>
                  {role === "admin" && <td>{order.buyer_name}</td>}
                  <td>{order.quantity}</td>
                  <td>{formatCurrency(order.unit_price)}</td>
                  <td><strong className="purchase-total">{formatCurrency(order.total_amount)}</strong></td>
                  <td>{formatOrderDate(order.ordered_at)}</td>
                  <td>
                    <span className={`status-pill ${status.className}`}>{status.label}</span>
                    {order.payment_confirmed_by && (
                      <span className="table-subtext">Confirmed by {order.payment_confirmed_by}</span>
                    )}
                    {order.refund_approved_by && (
                      <span className="table-subtext">Refunded by {order.refund_approved_by}</span>
                    )}
                  </td>
                  <td>
                    {role === "admin" && order.status === "pending_payment" && (
                      <button
                        className="button button-primary button-small"
                        type="button"
                        onClick={() => onAction(order, "confirm-payment")}
                      >
                        <ShieldCheck size={14} /> Confirm paid
                      </button>
                    )}
                    {role === "admin" && order.status === "return_requested" && (
                      <button
                        className="button button-primary button-small"
                        type="button"
                        onClick={() => onAction(order, "approve-refund")}
                      >
                        <RotateCcw size={14} /> Approve refund
                      </button>
                    )}
                    {role === "student" && order.status === "pending_payment" && (
                      <button
                        className="button button-danger button-small"
                        type="button"
                        onClick={() => onAction(order, "cancel")}
                      >
                        <XCircle size={14} /> Cancel order
                      </button>
                    )}
                    {role === "student" && order.status === "paid" && (
                      <button
                        className="button button-secondary button-small"
                        type="button"
                        onClick={() => onAction(order, "request-return")}
                      >
                        <RotateCcw size={14} /> Request return
                      </button>
                    )}
                    {role === "student" && order.status === "return_requested" && (
                      <span className="muted">Awaiting staff review</span>
                    )}
                    {["refunded", "cancelled"].includes(order.status) && (
                      <span className="muted">Complete</span>
                    )}
                    {role === "admin" && order.status === "paid" && (
                      <span className="muted">Payment confirmed</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default PurchasesTable;
