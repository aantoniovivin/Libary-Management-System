import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  ChartNoAxesColumnIncreasing,
  CircleAlert,
  Clock3,
} from "lucide-react";

const CATEGORIES = ["Programming", "Science", "Fiction", "History", "Business", "General"];
const CATEGORY_COLORS = ["#4f46e5", "#0ea5e9", "#8b5cf6", "#f59e0b", "#14b8a6", "#94a3b8"];
const INVENTORY_COLORS = ["#10b981", "#6366f1", "#f97316"];

function formatShortDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

function loanStatus(record) {
  if (record.returned) return { label: "Returned", className: "pill-returned" };
  if (record.is_overdue) return { label: "Overdue", className: "pill-overdue" };
  return { label: "Active", className: "pill-active" };
}

function OverviewPanel({ books, records, stats, role, onNavigate }) {
  const categoryData = CATEGORIES.map((category) => ({
    name: category,
    value: books.filter((book) => (book.category || "General") === category).length,
  }));
  const inventoryData = [
    { name: "Available", value: Number(stats.available) || 0 },
    { name: "Borrowed", value: Number(stats.borrowed) || 0 },
    { name: "Overdue", value: Number(stats.overdue) || 0 },
  ];
  const categoryTotal = categoryData.reduce((total, item) => total + item.value, 0);
  const categoriesWithBooks = categoryData.filter((item) => item.value > 0);
  const categoryGradient = categoryTotal
    ? `conic-gradient(${categoriesWithBooks.map((item, index) => {
      const previousValues = categoriesWithBooks
        .slice(0, index)
        .reduce((total, previous) => total + previous.value, 0);
      const start = (previousValues / categoryTotal) * 100;
      const end = start + (item.value / categoryTotal) * 100;
      return `${CATEGORY_COLORS[CATEGORIES.indexOf(item.name)]} ${start}% ${end}%`;
    }).join(", ")})`
    : "";
  const maxInventory = Math.max(...inventoryData.map((item) => item.value), 1);
  const recentRecords = [...records]
    .sort((left, right) => new Date(right.borrowed_at) - new Date(left.borrowed_at))
    .slice(0, 5);
  const overdueRecords = records.filter((record) => record.is_overdue).slice(0, 4);

  return (
    <div className="overview-content">
      <section className="overview-welcome">
        <div>
          <p className="eyebrow">YOUR LIBRARY, AT A GLANCE</p>
          <h2>Good to see you.</h2>
          <p>Here’s what’s happening across your collection today.</p>
        </div>
        <div className="welcome-illustration" aria-hidden="true">
          <BookOpen size={42} strokeWidth={1.5} />
          <span />
        </div>
      </section>

      <section className="chart-grid" aria-label="Library charts">
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div className="panel-heading-icon icon-lilac"><ChartNoAxesColumnIncreasing size={18} /></div>
            <div>
              <h2>Books by category</h2>
              <p>Distribution across your catalog</p>
            </div>
          </div>
          {categoryData.some((item) => item.value > 0) ? (
            <div className="category-chart">
              <div
                className="chart-donut"
                role="img"
                aria-label={`Book distribution by category, ${categoryTotal} titles`}
                style={{ background: categoryGradient }}
              >
                <div className="chart-center-label">
                  <strong>{books.length}</strong>
                  <span>titles</span>
                </div>
              </div>
              <div className="chart-legend">
                {categoryData.map((item, index) => (
                  <div className="legend-item" key={item.name}>
                    <span style={{ "--legend-color": CATEGORY_COLORS[index] }} />
                    <span>{item.name}</span>
                    <strong>{item.value}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="chart-empty">Add books to see category distribution.</div>
          )}
        </article>

        <article className="panel chart-panel">
          <div className="panel-heading">
            <div className="panel-heading-icon icon-mint"><ChartNoAxesColumnIncreasing size={18} /></div>
            <div>
              <h2>Inventory status</h2>
              <p>Available, borrowed, and overdue</p>
            </div>
          </div>
          <div className="inventory-chart" role="img" aria-label="Inventory status breakdown">
            {inventoryData.map((item, index) => (
              <div className="inventory-bar-row" key={item.name}>
                <div className="inventory-bar-label">
                  <span><i style={{ backgroundColor: INVENTORY_COLORS[index] }} />{item.name}</span>
                  <strong>{item.value}</strong>
                </div>
                <div
                  className="inventory-track"
                  role="progressbar"
                  aria-label={`${item.name} copies`}
                  aria-valuemin={0}
                  aria-valuemax={maxInventory}
                  aria-valuenow={item.value}
                >
                  <span
                    style={{
                      width: item.value ? `${Math.max(4, (item.value / maxInventory) * 100)}%` : "0%",
                      backgroundColor: INVENTORY_COLORS[index],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      <section className="activity-grid">
        <article className="panel activity-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">LATEST UPDATES</p>
              <h2>Recent activity</h2>
            </div>
            <button className="text-link" type="button" onClick={() => onNavigate("loans")}>
              View history <ArrowRight size={15} />
            </button>
          </div>
          {recentRecords.length ? (
            <div className="activity-list">
              {recentRecords.map((record) => {
                const status = loanStatus(record);
                return (
                  <div className="activity-row" key={record.id}>
                    <span className="activity-icon"><BookOpen size={17} /></span>
                    <div className="activity-detail">
                      <strong>{record.book_title}</strong>
                      <span>
                        {role === "admin" ? `${record.borrower_name} · ` : ""}
                        Borrowed {formatShortDate(record.borrowed_at)}
                      </span>
                    </div>
                    <span className={`status-pill ${status.className}`}>{status.label}</span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-panel">
              <span><Clock3 size={20} /></span>
              <strong>No recent activity</strong>
              <p>New loans will appear here.</p>
            </div>
          )}
        </article>

        <article className="panel alerts-panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">NEEDS ATTENTION</p>
              <h2>Overdue alerts</h2>
            </div>
            <span className="alert-count">{overdueRecords.length}</span>
          </div>
          {overdueRecords.length ? (
            <div className="alert-list">
              {overdueRecords.map((record) => (
                <div className="alert-row" key={record.id}>
                  <span className="alert-icon"><CalendarClock size={17} /></span>
                  <div className="activity-detail">
                    <strong>{record.book_title}</strong>
                    <span>
                      {role === "admin" ? `${record.borrower_name} · ` : ""}
                      Due {formatShortDate(record.due_date)}
                    </span>
                  </div>
                  <span className="alert-fine">₹{record.fine}</span>
                </div>
              ))}
              <button className="text-link alert-link" type="button" onClick={() => onNavigate("loans")}>
                Review overdue loans <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <div className="empty-panel">
              <span className="empty-panel-green"><CircleAlert size={20} /></span>
              <strong>All caught up</strong>
              <p>No overdue loans need attention.</p>
            </div>
          )}
        </article>
      </section>
    </div>
  );
}

export default OverviewPanel;
