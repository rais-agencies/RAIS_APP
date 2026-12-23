interface RaisLogoProps {
  compact?: boolean;
  tone?: "light" | "dark";
}

export function RaisLogo({ compact = false, tone = "dark" }: RaisLogoProps) {
  const primaryText = tone === "light" ? "text-white" : "text-[#070A11]";
  const subText = tone === "light" ? "text-slate-300" : "text-[#737373]";

  return (
    <div className="inline-flex items-center gap-2.5 select-none min-w-0 group">
      <div className="relative flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center rounded-full bg-[#0B1528] ring-1 ring-[#E5B842]/70 shadow-sm transition-transform duration-300 group-hover:scale-105">
        <img
          src="/icons/rais-logo.png"
          alt="RAIS Crown Emblem"
          width={44}
          height={44}
          className="h-full w-full rounded-full object-contain"
        />
      </div>

      {!compact && (
        <div className="leading-none min-w-0">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-display text-lg sm:text-xl font-extrabold tracking-tight ${primaryText}`}
            >
              RAIS
            </span>
            <span className="hidden sm:inline text-[11px] font-bold uppercase tracking-[0.14em] text-[#C59824]">
              Agencies
            </span>
          </div>
          <div
            className={`mt-0.5 text-[10px] font-medium tracking-wide truncate ${subText}`}
          >
            Packaging &amp; Frozen Store
          </div>
        </div>
      )}
    </div>
  );
}
