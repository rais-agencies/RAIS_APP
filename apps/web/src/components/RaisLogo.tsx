interface RaisLogoProps {
  compact?: boolean;
  tone?: "light" | "dark";
}

export function RaisLogo({ compact = false, tone = "dark" }: RaisLogoProps) {
  const primaryText = tone === "light" ? "text-white" : "text-[#070A11]";
  const subText = tone === "light" ? "text-slate-300" : "text-[#737373]";

  return (
    <div className="inline-flex items-center gap-2.5 select-none min-w-0">
      <div className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#070A11] ring-1 ring-[#E5B842]/50 shadow-xs">
        <svg
          viewBox="0 0 64 64"
          className="h-5 w-5 sm:h-6 sm:w-6"
          aria-hidden="true"
        >
          <path d="M12 22 L32 10 L52 22 L32 34 Z" fill="#E5B842" />
          <path d="M12 26 L30 37 L30 54 L12 43 Z" fill="#FFFFFF" />
          <path d="M52 26 L34 37 L34 54 L52 43 Z" fill="#38BDF8" />
        </svg>
      </div>
      <div className="min-w-0 leading-none">
        <div
          className={`font-display text-lg sm:text-xl font-extrabold tracking-tight truncate ${primaryText}`}
        >
          RAIS
        </div>
        {!compact && (
          <div
            className={`mt-0.5 text-[11px] font-semibold tracking-[0.14em] uppercase truncate ${subText}`}
          >
            Agencies
          </div>
        )}
      </div>
    </div>
  );
}
