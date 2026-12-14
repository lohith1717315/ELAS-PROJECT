import {
  ClipboardCheck,
  LayoutDashboard,
  LogIn,
  LogOut,
  ShieldCheck,
  UserRound,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";

const navigation: {
  to: string;
  label: string;
  icon: LucideIcon;
  requiresUser?: boolean;
  adminOnly?: boolean;
}[] = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/assess", label: "Assessment", icon: ClipboardCheck },
  { to: "/profile", label: "Profile", icon: UserRound, requiresUser: true },
  { to: "/admin", label: "Admin", icon: ShieldCheck, adminOnly: true },
];

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  async function handleLogout() {
    try {
      await logout();
      navigate("/");
    } catch (error) {
      console.error("Sign out failed:", error);
    }
  }

  const visibleNavigation = navigation.filter((item) => {
    if (item.requiresUser && !user) return false;
    if (item.adminOnly && user?.role !== "admin") return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-[#f4f8fc] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <Link
          to="/"
          className="flex items-center gap-3 border-b border-slate-100 px-6 py-5"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
            <img
              src="/logo.png"
              alt="ELAS Risk"
              className="h-full w-full object-contain"
            />
          </span>
          <span>
            <strong className="block text-sm font-bold text-slate-900">
              ELAS Risk
            </strong>
            <small className="text-xs text-slate-500">
              Explainable Loan Analytics
            </small>
          </span>
        </Link>

        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">
            Workspace
          </p>
          <nav className="space-y-1">
            {visibleNavigation.map((item) => (
              <SidebarLink
                key={item.to}
                {...item}
                active={
                  item.to === "/"
                    ? location.pathname === "/"
                    : location.pathname === item.to
                }
              />
            ))}
          </nav>
        </div>

        <div className="mt-auto border-t border-slate-100 p-4">
          {user ? (
            <>
              <div className="mb-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sky-100 text-sm font-bold text-sky-800">
                  {user.full_name.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <strong className="block truncate text-sm text-slate-800">
                    {user.full_name}
                  </strong>
                  <small className="block truncate text-xs capitalize text-slate-500">
                    {user.role}
                  </small>
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </>
          ) : (
            <div className="space-y-1">
              <Link
                to="/login"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-sky-50 hover:text-sky-800"
              >
                <LogIn className="h-4 w-4" />
                Sign in
              </Link>
              <Link
                to="/register"
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-sky-50 hover:text-sky-800"
              >
                <UserPlus className="h-4 w-4" />
                Register
              </Link>
            </div>
          )}
        </div>
      </aside>

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6 lg:justify-end">
          <Link to="/" className="flex items-center gap-2 lg:hidden">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
              <img
                src="/logo.png"
                alt="ELAS Risk"
                className="h-full w-full object-contain"
              />
            </span>
            <strong className="text-sm text-slate-900">ELAS Risk</strong>
          </Link>

          {user ? (
            <span className="hidden text-sm text-slate-600 sm:block">
              Welcome,{" "}
              <strong className="text-slate-900">{user.full_name}</strong>
            </span>
          ) : (
            <span className="text-sm text-slate-500">
              Explainable Loan Analytics
            </span>
          )}
        </header>

        <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 lg:hidden">
          {visibleNavigation.map((item) => (
            <SidebarLink
              key={item.to}
              {...item}
              active={
                item.to === "/"
                  ? location.pathname === "/"
                  : location.pathname === item.to
              }
              compact
            />
          ))}
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          ) : null}
        </nav>

        <main>
          <Outlet />
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-6 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 text-center text-xs text-slate-500 sm:flex-row sm:text-left">
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-sky-600" />
              XGBoost · SHAP TreeExplainer · ReportLab
            </p>
            <p>
              AI estimates support review; qualified people make final lending
              decisions.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}

function SidebarLink({
  to,
  label,
  icon: Icon,
  active,
  compact = false,
}: {
  to: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  compact?: boolean;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
        active
          ? "bg-sky-50 text-sky-800"
          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
        compact && "gap-2 rounded-lg px-3 py-2",
      )}
    >
      <Icon
        className={cn(
          "h-[18px] w-[18px] stroke-[1.8]",
          active ? "text-sky-600" : "text-slate-500",
        )}
      />
      {label}
    </Link>
  );
}