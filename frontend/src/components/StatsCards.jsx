import { AlertTriangle, BookCopy, BookOpenCheck, BookUp2 } from "lucide-react";

function percentage(value, total) {
  if (!total) return 0;
  return Math.round((value / total) * 100);
}

function StatsCards({ stats, recordCount }) {
  const total = Number(stats.total) || 0;
  const available = Number(stats.available) || 0;
  const borrowed = Number(stats.borrowed) || 0;
  const overdue = Number(stats.overdue) || 0;
  const cards = [
    {
      label: "Total copies",
      value: total,
      detail: "Across the catalog",
      icon: BookCopy,
      tone: "stat-indigo",
    },
    {
      label: "Available",
      value: available,
      detail: `${percentage(available, total)}% of inventory`,
      icon: BookOpenCheck,
      tone: "stat-green",
    },
    {
      label: "Borrowed",
      value: borrowed,
      detail: `${percentage(borrowed, total)}% of inventory`,
      icon: BookUp2,
      tone: "stat-amber",
    },
    {
      label: "Overdue",
      value: overdue,
      detail: `${percentage(overdue, recordCount)}% of loan records`,
      icon: AlertTriangle,
      tone: "stat-red",
    },
  ];

  return (
    <section className="stats-grid" aria-label="Library statistics">
      {cards.map(({ label, value, detail, icon: Icon, tone }) => (
        <article className={`stat-card ${tone}`} key={label}>
          <div className="stat-card-top">
            <span className="stat-icon"><Icon size={19} /></span>
            <span className="stat-label">{label}</span>
          </div>
          <strong className="stat-value">{value.toLocaleString()}</strong>
          <span className="stat-detail">{detail}</span>
        </article>
      ))}
    </section>
  );
}

export default StatsCards;