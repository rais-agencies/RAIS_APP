import type { LucideIcon } from "lucide-react";
import { Link } from "react-router";

interface EmptyStateAction {
  label: string;
  to?: string;
  onClick?: () => void;
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  tone?: "default" | "error";
  compact?: boolean;
  primaryAction?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
}

/** Shared accessible empty and error state card supporting light and dark Obsidian surfaces. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  tone = "default",
  compact = false,
  primaryAction,
  secondaryAction,
}: EmptyStateProps) {
  const isError = tone === "error";

  return (
    <div
      className={`rounded-3xl border text-center ${
        isError
          ? "border-rose-200 dark:border-rose-500/30 bg-rose-50/40 dark:bg-rose-950/20"
          : "border-dashed border-[#D4D3CE] dark:border-white/15 bg-white dark:bg-[#101724]"
      } ${compact ? "p-6 sm:p-7 space-y-2.5" : "p-8 sm:p-10 space-y-3.5"}`}
    >
      <div
        className={`mx-auto flex items-center justify-center rounded-2xl ${
          compact ? "h-11 w-11" : "h-14 w-14"
        } ${
          isError
            ? "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
            : "bg-[#F7F7F5] text-[#737373] dark:bg-white/[0.06] dark:text-[#E5B842]"
        }`}
      >
        <Icon className={compact ? "h-5 w-5" : "h-7 w-7"} aria-hidden="true" />
      </div>

      <h2
        className={`font-display font-bold tracking-tight text-[#171717] ${
          compact ? "text-base" : "text-lg sm:text-xl"
        }`}
      >
        {title}
      </h2>

      <p className="mx-auto max-w-md text-xs sm:text-sm leading-relaxed text-[#737373]">
        {description}
      </p>

      {(primaryAction || secondaryAction) && (
        <div className="flex flex-wrap justify-center gap-2.5 pt-1">
          {primaryAction &&
            (primaryAction.to ? (
              <Link
                to={primaryAction.to}
                className="tap-spring inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] hover:bg-slate-900 dark:bg-[#E5B842] dark:text-[#070A11] keep-dark-ink"
              >
                {primaryAction.label}
              </Link>
            ) : (
              <button
                type="button"
                onClick={primaryAction.onClick}
                className="tap-spring inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#070A11] px-4 py-2 text-xs font-bold text-[#E5B842] hover:bg-slate-900 dark:bg-[#E5B842] dark:text-[#070A11] cursor-pointer"
              >
                {primaryAction.label}
              </button>
            ))}

          {secondaryAction &&
            (secondaryAction.to ? (
              <Link
                to={secondaryAction.to}
                className="tap-spring inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#E2E1DC] dark:border-white/15 bg-white dark:bg-white/[0.04] px-4 py-2 text-xs font-bold text-[#171717] hover:border-[#070A11] dark:hover:border-[#E5B842]"
              >
                {secondaryAction.label}
              </Link>
            ) : (
              <button
                type="button"
                onClick={secondaryAction.onClick}
                className="tap-spring inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#E2E1DC] dark:border-white/15 bg-white dark:bg-white/[0.04] px-4 py-2 text-xs font-bold text-[#171717] hover:border-[#070A11] dark:hover:border-[#E5B842] cursor-pointer"
              >
                {secondaryAction.label}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
