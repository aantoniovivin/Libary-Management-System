import {
  BarChart3,
  BookOpen,
  ClipboardList,
  LayoutDashboard,
  LibraryBig,
  ShoppingBag,
  X,
} from "lucide-react";

function Sidebar({ activeView, role, isOpen, onNavigate, onClose }) {
  const links = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "catalog", label: "Book catalog", icon: LibraryBig },
    { id: "loans", label: "Loans & history", icon: ClipboardList },
    {
      id: "purchases",
      label: role === "admin" ? "Sales & orders" : "My purchases",
      icon: ShoppingBag,
    },
    ...(role === "admin" ? [{ id: "reports", label: "Reports", icon: BarChart3 }] : []),
  ];

  return (
    <>
      {isOpen && (
        <button
          className="sidebar-backdrop"
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
        />
      )}
      <aside className={`sidebar ${isOpen ? "sidebar-open" : ""}`} aria-label="Primary navigation">
        <div className="sidebar-brand">
          <span className="sidebar-logo"><BookOpen size={21} /></span>
          <span className="sidebar-brand-name">folio<span>.</span></span>
          <button
            className="icon-button sidebar-close"
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={19} />
          </button>
        </div>

        <p className="sidebar-section-label">WORKSPACE</p>
        <nav className="sidebar-nav">
          {links.map(({ id, label, icon: Icon }) => (
            <button
              className={`nav-link ${activeView === id ? "nav-link-active" : ""}`}
              key={id}
              type="button"
              aria-current={activeView === id ? "page" : undefined}
              onClick={() => onNavigate(id)}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="sidebar-note-icon"><BookOpen size={17} /></span>
            <div>
              <strong>Keep reading</strong>
              <span>Good books, well managed.</span>
            </div>
          </div>
          <span className="sidebar-version">LIBRARY WORKSPACE</span>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
