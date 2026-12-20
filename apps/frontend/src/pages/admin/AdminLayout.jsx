import { createElement } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import {
  FiActivity,
  FiBell,
  FiCalendar,
  FiCreditCard,
  FiFilm,
  FiGrid,
  FiMessageSquare,
  FiMonitor,
  FiPercent,
  FiSettings,
  FiShield,
  FiUsers,
  FiVideo,
  FiXCircle,
} from "react-icons/fi";
import mainLogo from "../../assets/main-icon.png";
import { useAuth } from "../../context/AuthContext";

const links = [
  { to: "/admin", label: "Overview", icon: FiGrid, end: true },
  { to: "/admin/movies", label: "Movies", icon: FiFilm },
  { to: "/admin/theaters", label: "Theatres", icon: FiVideo },
  { to: "/admin/screens", label: "Screens", icon: FiMonitor },
  { to: "/admin/shows", label: "Showtimes", icon: FiCalendar },
  { to: "/admin/bookings", label: "Bookings", icon: FiActivity },
  { to: "/admin/payments", label: "Payments", icon: FiCreditCard },
  { to: "/admin/users", label: "Customers", icon: FiUsers },
  { to: "/admin/audit-logs", label: "Audit log", icon: FiShield },
  { to: "/admin/coupons", label: "Coupons", icon: FiPercent },
  { to: "/admin/reviews", label: "Reviews", icon: FiMessageSquare },
  { to: "/admin/notifications", label: "Notifications", icon: FiBell },
  { to: "/admin/settings", label: "Settings", icon: FiSettings },
  { to: "/admin/refunds", label: "Refunds", icon: FiXCircle },
];

const AdminLayout = () => {
  const { user, logoutRequest } = useAuth();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-[#f7f7fa] text-[var(--bms-ink)]">
      <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[var(--bms-border)] bg-white px-4 shadow-sm sm:px-7">
        <Link to="/admin" aria-label="BookMyScreen admin overview">
          <img src={mainLogo} alt="BookMyScreen" className="h-8 w-auto" />
        </Link>
        <div className="flex items-center gap-3">
          <span className="hidden text-right sm:block">
            <span className="block text-xs font-semibold">{user?.name || "Administrator"}</span>
            <span className="block text-[11px] text-[var(--bms-muted)]">Administrator</span>
          </span>
          <span className="grid h-9 w-9 place-items-center rounded-full bg-rose-50 font-bold text-[var(--bms-primary)]">
            {(user?.name || user?.email || "A").slice(0, 1).toUpperCase()}
          </span>
          <Link className="hidden text-sm font-medium text-gray-600 hover:text-[var(--bms-primary)] md:inline" to="/">
            View site
          </Link>
          <button type="button" className="bms-button-secondary min-h-9 px-3 text-xs" onClick={logoutRequest}>
            Sign out
          </button>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1600px]">
        <aside className="sticky top-[68px] hidden h-[calc(100vh-68px)] w-[248px] shrink-0 flex-col border-r border-[var(--bms-border)] bg-white px-3 py-5 lg:flex">
          <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">
            Workspace
          </p>
          <nav aria-label="Admin navigation" className="scrollbar-hide flex-1 space-y-1 overflow-y-auto">
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-semibold transition ${
                    isActive
                      ? "bg-rose-50 text-[var(--bms-primary)]"
                      : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                  }`
                }
              >
                {createElement(Icon, { "aria-hidden": true, className: "text-[17px]" })}
                {label}
              </NavLink>
            ))}
          </nav>
          <p className="px-3 pt-4 text-[10px] text-gray-400">BookMyScreen operations</p>
        </aside>

        <div className="min-w-0 flex-1">
          <nav
            aria-label="Admin navigation"
            className="scrollbar-hide sticky top-[68px] z-20 flex gap-1 overflow-x-auto border-b border-[var(--bms-border)] bg-white px-3 py-2 lg:hidden"
          >
            {links.map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/admin"}
                className={({ isActive }) =>
                  `shrink-0 rounded-lg px-3 py-2 text-xs font-semibold ${
                    isActive ? "bg-rose-50 text-[var(--bms-primary)]" : "text-gray-600"
                  }`
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <main key={location.pathname} className="mx-auto w-full max-w-[1280px] p-4 sm:p-7 lg:p-9">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};

export default AdminLayout;
