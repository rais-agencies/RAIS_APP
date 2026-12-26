interface RaisLogoProps {
  size?: "sm" | "md";
  tone?: "light" | "dark";
}

export function RaisLogo({ size = "md", tone = "dark" }: RaisLogoProps) {
  const dim =
    size === "sm" ? "h-8 w-8" : "h-9 w-9 sm:h-10 sm:w-10";
  const ring =
    tone === "light" ? "ring-[#E5B842]/80" : "ring-[#E5B842]/70";

  return (
    <div className="inline-flex items-center shrink-0 select-none group">
      <div
        className={`relative flex ${dim} shrink-0 items-center justify-center rounded-full bg-[#0B1528] ring-1 ${ring} shadow-sm transition-transform duration-300 group-hover:scale-105`}
      >
        <img
          src="/icons/rais-logo-sm.webp"
          alt="RAIS Agencies"
          width={40}
          height={40}
          decoding="async"
          className="h-full w-full rounded-full object-contain"
        />
      </div>
    </div>
  );
}
