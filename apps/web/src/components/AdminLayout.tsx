import type { ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import {
  Boxes,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  Lock,
  LogOut,
  PackageCheck,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { RaisLogo } from "./RaisLogo";

interface AdminLayoutProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

const ADMIN_TABS = [
  { to: "/admin", label: "Overview", mobileLabel: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/orders", label: "Orders & Dispatch", mobileLabel: "Orders", icon: PackageCheck, end: false },
  { to: "/admin/products", label: "Products & CSV", mobileLabel: "Products", icon: Boxes, end: false },
  { to: "/admin/customers", label: "Customers & B2B", mobileLabel: "Customers", icon: Users, end: false },
  { to: "/admin/catalog", label: "Categories", mobileLabel: "Catalog", icon: FolderTree, end: false },
  { to: "/admin/settings", label: "Rules & Billing", mobileLabel: "Rules", icon: SlidersHorizontal, end: false },
];

const MOBILE_ADMIN_TABS = ADMIN_TABS.filter((t) => t.mobileLabel !== "Catalog");

export function AdminLayout({
  title,
  subtitle,
  actions,
  children,
}: AdminLayoutProps) {
  const { user, loadingAuth, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-4">
        <div className="h-16 animate-pulse rounded-2xl bg-[#070A11]/90" />
        <div className="h-72 animate-pulse rounded-2xl border border-[#EAE9E4] bg-white" />
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg px-4 pt-12">
        <div className="space-y-4 rounded-2xl border border-[#EAE9E4] bg-white p-7 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#070A11] text-[#E5B842]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#171717]">
            Administrator Access Required
          </h1>
          <p className="text-xs text-[#737373]">
            {user
              ? `Signed in as ${user.fullName}. Admin privileges are required to manage operations.`
              : "Sign in with an administrator account to open the RAIS console."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <Link
              to={`/login?next=${encodeURIComponent(location.pathname)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842]"
            >
              Sign In as Admin
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-[#EAE9E4] px-4 py-2 text-xs font-semibold text-[#171717] hover:bg-[#F7F7F5]"
            >
              Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#12141A] dark:bg-[#070A11] dark:text-[#F8FAFC]">
      {/* Standalone Operations Top Bar (Separate from Consumer Store Header) */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070A11] text-white print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-3.5 pt-[max(0.55rem,env(safe-area-inset-top))] pb-2.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <RaisLogo tone="light" />
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E5B842]/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#E5B842] whitespace-nowrap">
              <ShieldCheck className="h-3 w-3 shrink-0" />
              Admin
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-xs font-medium text-slate-300 truncate max-w-[140px]">
              {user.fullName}
            </span>
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-white/10"
            >
              <span>Storefront</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate("/login");
              }}
              aria-label="Sign out of Admin"
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:bg-rose-600 hover:text-white transition cursor-pointer"
            >
              <LogOut className="h-3 w-3" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Desktop Admin Navigation Tabs */}
        <nav
          aria-label="Admin sections"
          className="mx-auto hidden md:flex max-w-7xl gap-1 overflow-x-auto border-t border-white/10 px-6 py-2"
        >
          {ADMIN_TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? "bg-[#E5B842] text-[#070A11] font-bold"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      {/* Main Operations Content */}
      <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 overflow-x-clip px-3.5 pt-4 pb-24 sm:px-6 md:pt-6 md:pb-10 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#070A11] dark:text-white">
              {title}
            </h1>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                {subtitle}
              </p>
            )}
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {actions}
            </div>
          )}
        </div>

        <div className="min-w-0">{children}</div>
      </main>

      {/* Dedicated Admin Mobile Bottom Navigation (Zero Cart / Consumer Store Clutter) */}
      <nav
        aria-label="Admin mobile navigation"
        className="fixed inset-x-2.5 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 flex items-center justify-between rounded-2xl border border-white/15 bg-[#070A11]/95 px-1.5 py-1 shadow-xl backdrop-blur-xl md:hidden print:hidden"
      >
        {MOBILE_ADMIN_TABS.map(({ to, mobileLabel, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 min-h-[48px] text-[10px] font-bold transition ${
                isActive
                  ? "bg-[#E5B842] text-[#070A11]"
                  : "text-slate-300 hover:text-white"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{mobileLabel}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
