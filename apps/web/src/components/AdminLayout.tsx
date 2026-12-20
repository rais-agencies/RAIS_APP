import type { ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router";
import {
  Boxes,
  FolderTree,
  LayoutDashboard,
  Lock,
  PackageCheck,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface AdminLayoutProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

const ADMIN_TABS = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Products & CSV", icon: Boxes, end: false },
  {
    to: "/admin/orders",
    label: "Orders & Dispatch",
    icon: PackageCheck,
    end: false,
  },
  {
    to: "/admin/customers",
    label: "Customers & Wholesale",
    icon: Users,
    end: false,
  },
  {
    to: "/admin/catalog",
    label: "Categories & Brands",
    icon: FolderTree,
    end: false,
  },
  {
    to: "/admin/settings",
    label: "Coupons, Delivery & Logs",
    icon: SlidersHorizontal,
    end: false,
  },
];

export function AdminLayout({
  title,
  subtitle,
  actions,
  children,
}: AdminLayoutProps) {
  const { user, loadingAuth } = useAuth();
  const location = useLocation();

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-4">
        <div className="h-36 animate-pulse rounded-2xl bg-[#070A11]/90" />
        <div className="h-72 animate-pulse rounded-2xl border border-[#EAE9E4] bg-white" />
      </div>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-lg px-4 pt-10">
        <div className="space-y-4 rounded-2xl border border-[#EAE9E4] bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#070A11] text-[#E5B842]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-[#171717]">
            Administrator Access Required
          </h1>
          <p className="text-sm text-[#737373]">
            {user
              ? `Signed in as ${user.fullName} (${user.accountType}). An active RAIS administrator role is required to open the operations console.`
              : "Sign in with an active RAIS administrator account to manage inventory, pricing, fulfilment, and business approvals."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={`/login?next=${encodeURIComponent(location.pathname)}`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#070A11] px-5 py-2.5 text-sm font-bold text-[#E5B842] transition hover:bg-slate-900"
            >
              Sign In as Admin
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-[#EAE9E4] px-5 py-2.5 text-sm font-semibold text-[#171717] hover:bg-[#F7F7F5]"
            >
              Back to Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
      <section className="overflow-hidden rounded-3xl bg-[#070A11] text-white shadow-sm">
        <div className="flex flex-col gap-4 px-5 pt-6 pb-4 sm:flex-row sm:items-end sm:justify-between sm:px-7">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold tracking-wider text-[#E5B842] uppercase">
              <ShieldCheck className="h-3.5 w-3.5" />
              RAIS Operations Console
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {title}
            </h1>
            {subtitle && (
              <p className="max-w-2xl text-sm text-slate-300">{subtitle}</p>
            )}
          </div>
          {actions && (
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
          )}
        </div>

        <nav
          aria-label="Admin sections"
          className="flex gap-1.5 overflow-x-auto border-t border-white/10 px-4 py-2.5 sm:px-6"
        >
          {ADMIN_TABS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  isActive
                    ? "bg-[#E5B842] text-[#070A11] shadow-sm"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>
      </section>

      <div>{children}</div>
    </div>
  );
}
