import { LogOut, Menu, Search, X } from "lucide-react";

const VIEW_TITLES = {
  overview: "Overview",
  catalog: "Book catalog",
  loans: "Loans & history",
  reports: "Reports",
};

function Navbar({
  username,
  role,
  activeView,
  search,
  onSearchChange,
  onToggleSidebar,
  onLogout,
}) {
  const initials = username?.trim().charAt(0).toUpperCase() || "U";

  return (
    <header className="topbar">
      <div className="topbar-heading">
        <button
          className="icon-button mobile-menu-button"
          type="button"
          onClick={onToggleSidebar}
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>
        <div>
          <p className="eyebrow">LIBRARY WORKSPACE</p>
          <h1>
            {activeView === "purchases"
              ? role === "admin" ? "Sales & orders" : "My purchases"
              : VIEW_TITLES[activeView] || "Library"}
          </h1>
        </div>
      </div>

      <label className="quick-search">
        <Search size={18} aria-hidden="true" />
        <span className="sr-only">Quick search books</span>
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search books, authors, ISBN..."
        />
        {search && (
          <button
            className="quick-search-clear"
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
          >
            <X size={15} />
          </button>
        )}
      </label>

      <div className="topbar-account">
        <div className="user-avatar" aria-hidden="true">{initials}</div>
        <div className="user-identity">
          <strong>{username}</strong>
          <span className={`role-pill role-${role}`}>{role}</span>
        </div>
        <button className="button button-quiet logout-button" type="button" onClick={onLogout}>
          <LogOut size={17} />
          <span>Log out</span>
        </button>
      </div>
    </header>
  );
}

export default Navbar;