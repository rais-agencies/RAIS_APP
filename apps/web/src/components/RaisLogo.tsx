interface RaisLogoProps {
  compact?: boolean;
  tone?: "light" | "dark";
}

export function RaisLogo({ compact = false, tone = "dark" }: RaisLogoProps) {
  const primaryText = tone === "light" ? "text-white" : "text-[#070A11]";
  const subText = tone === "light" ? "text-slate-300" : "text-slate-600";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#070A11] ring-1 ring-[#E5B842]/45 shadow-sm">
        <svg
          viewBox="0 0 64 64"
          className="h-6 w-6"
          aria-hidden="true"
        >
          <path d="M12 22 L32 10 L52 22 L32 34 Z" fill="#E5B842" />
          <path d="M12 26 L30 37 L30 54 L12 43 Z" fill="#FFFFFF" />
          <path d="M52 26 L34 37 L34 54 L52 43 Z" fill="#38BDF8" />
        </svg>
      </div>
      <div className="leading-none">
        <div className={`font-display text-lg font-extrabold tracking-tight ${primaryText}`}>
          RAIS <span className="text-[#C59824]">AGENCIES</span>
        </div>
        {!compact && (
          <div className={`mt-1 text-[11px] font-medium tracking-wide uppercase ${subText}`}>
            Rayachoty · Packaging &amp; Frozen
          </div>
        )}
      </div>
    </div>
  );
}
