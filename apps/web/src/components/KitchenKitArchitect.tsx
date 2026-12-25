import { useMemo, useState } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import {
  Check,
  ChefHat,
  Coffee,
  Flame,
  Pizza,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Truck,
} from "lucide-react";
import type { CatalogPreviewItem, DeliveryCheckResult } from "@rais/shared";
import { useCart } from "../context/CartContext";
import { formatPaiseToInr } from "../lib/api";
import { triggerHapticTap } from "../lib/haptics";

type FormatKey = "pizzeria" | "burger" | "momos" | "cafe";

const FORMATS: Array<{
  key: FormatKey;
  label: string;
  icon: typeof Pizza;
  keywords: string[];
}> = [
  {
    key: "pizzeria",
    label: "Pizzeria",
    icon: Pizza,
    keywords: ["pizza", "mozzarella", "oregano", "chilli", "cheese"],
  },
  {
    key: "burger",
    label: "Burger QSR",
    icon: Flame,
    keywords: ["burger", "fries", "bun", "mayo", "sauce", "nugget"],
  },
  {
    key: "momos",
    label: "Momo Bar",
    icon: ChefHat,
    keywords: ["momo", "container", "spring", "dip", "schezwan", "chili"],
  },
  {
    key: "cafe",
    label: "Cafe Pack",
    icon: Coffee,
    keywords: ["cup", "paper", "butter", "cheese", "fries", "box"],
  },
];

interface KitchenKitArchitectProps {
  catalogPool: CatalogPreviewItem[];
  activeDelivery?: DeliveryCheckResult | null;
}

export function KitchenKitArchitect({
  catalogPool,
  activeDelivery,
}: KitchenKitArchitectProps) {
  const { addToCart } = useCart();
  const [format, setFormat] = useState<FormatKey>("pizzeria");
  const [dailyOrders, setDailyOrders] = useState(50);
  const [addingKit, setAddingKit] = useState(false);
  const [kitResult, setKitResult] = useState<string | null>(null);

  const selectedFmt = FORMATS.find((f) => f.key === format) ?? FORMATS[0]!;
  const frozenEligible = activeDelivery ? activeDelivery.frozen.eligible : true;

  // Match real in-stock priced catalog items matching this kitchen format
  const kitItems = useMemo(() => {
    const valid = catalogPool.filter(
      (p) =>
        p.pricingStatus === "CONFIGURED" &&
        (p.promoPricePaise ?? p.retailPricePaise) !== null &&
        p.stockStatus === "IN_STOCK" &&
        !p.isTemporarilyUnavailable,
    );

    const unique = Array.from(new Map(valid.map((p) => [p.id, p])).values());
    const scored = unique
      .map((item) => {
        const hay = `${item.name} ${item.categoryName} ${item.brandName ?? ""}`.toLowerCase();
        const hits = selectedFmt.keywords.reduce(
          (acc, kw) => (hay.includes(kw) ? acc + 1 : acc),
          0,
        );
        return { item, hits };
      })
      .filter((x) => x.hits > 0)
      .sort((a, b) => b.hits - a.hits);

    // Ensure a crisp split between Packaging & Frozen when possible
    const pkgMatches = scored
      .filter((x) => x.item.fulfilmentType === "NATIONAL_PACKAGING")
      .slice(0, 2);
    const frozenMatches = scored
      .filter((x) => x.item.fulfilmentType === "LOCAL_FROZEN")
      .slice(0, 2);

    const combined = [...pkgMatches, ...frozenMatches].map((x) => x.item);
    if (combined.length >= 2) return combined;
    return scored.slice(0, 4).map((x) => x.item);
  }, [catalogPool, selectedFmt]);

  const kitBreakdown = useMemo(() => {
    const scaleFactor = Math.max(1, Math.round(dailyOrders / 50));
    return kitItems.map((item) => {
      const unitPaise = item.promoPricePaise ?? item.retailPricePaise ?? 0;
      const baseMin = Math.max(1, item.minOrderQty || 1);
      const isPkg = item.fulfilmentType === "NATIONAL_PACKAGING";
      const suggestedQty = Math.max(
        baseMin,
        isPkg ? scaleFactor : Math.min(10, scaleFactor * 2),
      );
      const blockedByPin = !isPkg && !frozenEligible;
      return {
        item,
        unitPaise,
        suggestedQty,
        lineTotalPaise: unitPaise * suggestedQty,
        blockedByPin,
      };
    });
  }, [kitItems, dailyOrders, frozenEligible]);

  const eligibleLines = kitBreakdown.filter((l) => !l.blockedByPin);
  const packagingSubtotalPaise = kitBreakdown
    .filter((l) => l.item.fulfilmentType === "NATIONAL_PACKAGING")
    .reduce((sum, l) => sum + l.lineTotalPaise, 0);
  const frozenSubtotalPaise = kitBreakdown
    .filter((l) => l.item.fulfilmentType === "LOCAL_FROZEN" && !l.blockedByPin)
    .reduce((sum, l) => sum + l.lineTotalPaise, 0);
  const totalKitPaise = packagingSubtotalPaise + frozenSubtotalPaise;

  const handleAddCompleteKit = async () => {
    if (eligibleLines.length === 0 || addingKit) return;
    triggerHapticTap("medium");
    setAddingKit(true);
    setKitResult(null);
    let addedCount = 0;
    try {
      for (let i = 0; i < eligibleLines.length; i++) {
        const line = eligibleLines[i]!;
        await addToCart(
          line.item.id,
          line.suggestedQty,
          i === eligibleLines.length - 1,
        );
        addedCount++;
      }
      setKitResult(`Added ${addedCount} live RAIS SKUs to your cart`);
    } catch {
      setKitResult("Some items could not be added; review cart drawer");
    } finally {
      setAddingKit(false);
    }
  };

  if (kitBreakdown.length === 0) return null;

  return (
    <section
      aria-label="Smart Outlet Kit Architect"
      className="cv-auto relative min-w-0 overflow-hidden rounded-[28px] border border-white/12 bg-gradient-to-br from-[#0F1729] via-[#090E1A] to-[#05070C] p-4 sm:p-7 text-white shadow-[0_24px_64px_-20px_rgba(0,0,0,0.85)]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(229,184,66,0.14)_0%,transparent_70%)]"
      />

      {/* Header */}
      <div className="relative flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <div className="font-mono-tech inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#E5B842]">
            <Sparkles className="h-3.5 w-3.5" />
            2026 COMMERCIAL CONFIGURATOR
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
            Outlet Supply Kit Architect
          </h2>
          <p className="text-xs text-slate-300">
            Configure daily kitchen volume to bundle real Packaging + Cold-Chain SKUs in 1 tap.
          </p>
        </div>

        {/* Outlet Format Switcher */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-black/30 p-1">
          {FORMATS.map((f) => {
            const Icon = f.icon;
            const active = format === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => {
                  triggerHapticTap("light");
                  setFormat(f.key);
                  setKitResult(null);
                }}
                className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  active ? "text-[#05070C] keep-dark-ink" : "text-slate-300 hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="kit-format-pill"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#F3CA52] to-[#C8971C]"
                  />
                )}
                <Icon className={`relative z-10 h-3.5 w-3.5 ${active ? "keep-dark-ink" : ""}`} />
                <span className="relative z-10">{f.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Orders Volume Slider */}
      <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-3 mb-2">
          <span className="text-xs font-semibold text-slate-200">
            Outlet Daily Capacity
          </span>
          <span className="font-mono-tech rounded-full bg-[#E5B842]/15 border border-[#E5B842]/40 px-3 py-0.5 text-xs font-bold text-[#E5B842]">
            {dailyOrders} ORDERS / DAY
          </span>
        </div>
        <input
          type="range"
          min={25}
          max={250}
          step={25}
          value={dailyOrders}
          onChange={(e) => setDailyOrders(Number(e.target.value))}
          aria-label="Daily orders volume"
          className="h-2 w-full cursor-pointer accent-[#E5B842]"
        />
        <div className="font-mono-tech mt-1 flex justify-between text-[9.5px] text-slate-400">
          <span>25/day (Starter)</span>
          <span>125/day (Cafe)</span>
          <span>250/day (High-Vol)</span>
        </div>
      </div>

      {/* Matched Live SKU Lines */}
      <div className="mt-4 grid min-w-0 gap-2.5 sm:grid-cols-2">
        {kitBreakdown.map((line) => {
          const isFrozen = line.item.fulfilmentType === "LOCAL_FROZEN";
          return (
            <div
              key={line.item.id}
              className={`min-w-0 overflow-hidden flex items-center justify-between gap-2.5 rounded-2xl border p-3 transition ${
                line.blockedByPin
                  ? "border-rose-500/30 bg-rose-950/20 opacity-65"
                  : "border-white/10 bg-white/[0.04]"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="studio-plinth keep-light-photo h-12 w-12 shrink-0 overflow-hidden rounded-xl p-1">
                  <img
                    src={
                      line.item.imageUrl ||
                      (isFrozen
                        ? "/assets/placeholders/frozen-coldchain-view.svg"
                        : "/assets/placeholders/packaging-spec-view.svg")
                    }
                    alt={line.item.name}
                    width={48}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[9.5px] font-bold">
                    {isFrozen ? (
                      <span className="font-mono-tech inline-flex items-center gap-0.5 text-[#38BDF8]">
                        <Snowflake className="h-2.5 w-2.5" />
                        50 KM FROZEN
                      </span>
                    ) : (
                      <span className="font-mono-tech inline-flex items-center gap-0.5 text-[#E5B842]">
                        <Truck className="h-2.5 w-2.5" />
                        PAN-INDIA
                      </span>
                    )}
                    {line.blockedByPin && (
                      <span className="text-rose-400">· Outside Zone</span>
                    )}
                  </div>
                  <Link
                    to={`/products/${line.item.slug}`}
                    className="block truncate text-xs font-bold text-white hover:text-[#E5B842]"
                  >
                    {line.item.name}
                  </Link>
                  <div className="font-mono-tech text-[10.5px] text-slate-400">
                    {line.suggestedQty} × {formatPaiseToInr(line.unitPaise)}
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                <div className="font-mono-tech text-xs font-extrabold text-white">
                  {formatPaiseToInr(line.lineTotalPaise)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Split Totals & 1-Tap Cart Trigger */}
      <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/35 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <div className="text-[10px] text-slate-400">Eligible Kit Total</div>
            <div className="font-mono-tech text-lg font-extrabold text-[#E5B842]">
              {formatPaiseToInr(totalKitPaise)}
            </div>
          </div>
          <div className="font-mono-tech space-y-0.5 text-[10.5px] text-slate-300">
            <div>Packaging: {formatPaiseToInr(packagingSubtotalPaise)}</div>
            <div className={frozenEligible ? "text-[#38BDF8]" : "text-rose-300"}>
              Frozen:{" "}
              {frozenEligible
                ? formatPaiseToInr(frozenSubtotalPaise)
                : `Skipped (PIN ${activeDelivery?.pincode} > 50km)`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {kitResult && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
              <Check className="h-3.5 w-3.5" />
              {kitResult}
            </span>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            disabled={addingKit || eligibleLines.length === 0}
            onClick={() => void handleAddCompleteKit()}
            className="inline-flex h-11 flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#F3CA52] to-[#C8971C] px-5 text-xs font-extrabold text-[#05070C] keep-dark-ink shadow-[0_8px_24px_rgba(229,184,66,0.3)] hover:brightness-105 disabled:opacity-50 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4 keep-dark-ink" />
            {addingKit
              ? "Bundling Kit..."
              : `Add ${eligibleLines.length}-Item Kit to Cart`}
          </motion.button>
        </div>
      </div>
    </section>
  );
}
