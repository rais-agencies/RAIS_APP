import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  LayoutGrid,
  RefreshCw,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Truck,
  X,
  Zap,
} from "lucide-react";
import type { CatalogPreviewItem, DeliveryCheckResult } from "@rais/shared";
import { useCart } from "../context/CartContext";
import { formatPaiseToInr } from "../lib/api";
import { triggerHapticTap } from "../lib/haptics";
import { ProductPreviewCard } from "./ProductPreviewCard";

export type ShowcaseMode = "stage3d" | "swipe" | "matrix";

interface SpatialProductCoverflowProps {
  items: CatalogPreviewItem[];
  activeDelivery?: DeliveryCheckResult | null;
}

function getFallbackImg(isFrozen: boolean) {
  return isFrozen
    ? "/assets/placeholders/frozen-coldchain-view.svg"
    : "/assets/placeholders/packaging-spec-view.svg";
}

function SwipeDeckCard({
  item,
  isTop,
  depth,
  onSkip,
  onAdd,
  activeDelivery,
}: {
  item: CatalogPreviewItem;
  isTop: boolean;
  depth: number;
  onSkip: () => void;
  onAdd: () => void;
  activeDelivery?: DeliveryCheckResult | null;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-160, 0, 160], [-14, 0, 14]);
  const addOpacity = useTransform(x, [25, 100], [0, 1]);
  const skipOpacity = useTransform(x, [-100, -25], [1, 0]);

  const isFrozen = item.fulfilmentType === "LOCAL_FROZEN";
  const fallbackImg = getFallbackImg(isFrozen);
  const [imgSrc, setImgSrc] = useState(item.imageUrl || fallbackImg);
  const effectivePrice = item.promoPricePaise ?? item.retailPricePaise;
  const purchasable =
    item.pricingStatus === "CONFIGURED" &&
    effectivePrice !== null &&
    item.stockStatus === "IN_STOCK" &&
    !item.isTemporarilyUnavailable;
  const frozenBlocked = Boolean(
    activeDelivery && isFrozen && !activeDelivery.frozen.eligible,
  );

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > 85) {
      if (purchasable && !frozenBlocked) {
        triggerHapticTap("medium");
        onAdd();
      } else {
        onSkip();
      }
    } else if (info.offset.x < -85) {
      triggerHapticTap("light");
      onSkip();
    }
  };

  return (
    <motion.div
      style={{
        x: isTop ? x : 0,
        rotate: isTop ? rotate : depth * 1.6,
        zIndex: 30 - depth,
      }}
      initial={{ scale: 0.92, y: 18, opacity: 0 }}
      animate={{
        scale: 1 - depth * 0.055,
        y: depth * 11,
        opacity: 1 - depth * 0.16,
      }}
      exit={{
        x: 240,
        opacity: 0,
        scale: 0.85,
        transition: { duration: 0.22 },
      }}
      transition={{ type: "spring", stiffness: 360, damping: 28 }}
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={isTop ? handleDragEnd : undefined}
      className={`absolute inset-x-0 top-0 mx-auto w-full max-w-[330px] overflow-hidden rounded-[26px] border border-white/15 bg-gradient-to-b from-[#131C2E] to-[#080C15] p-3.5 text-white shadow-[0_24px_60px_-15px_rgba(0,0,0,0.85)] ${
        isTop ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"
      }`}
    >
      {/* Dynamic Swipe Right = ADD stamp */}
      {isTop && purchasable && !frozenBlocked && (
        <motion.div
          style={{ opacity: addOpacity }}
          className="pointer-events-none absolute right-5 top-5 z-20 rounded-xl border-2 border-emerald-400 bg-emerald-500/20 px-3 py-1 font-mono-tech text-xs font-extrabold tracking-widest text-emerald-300 backdrop-blur-md"
        >
          + ADD TO CART
        </motion.div>
      )}
      {/* Dynamic Swipe Left = SKIP stamp */}
      {isTop && (
        <motion.div
          style={{ opacity: skipOpacity }}
          className="pointer-events-none absolute left-5 top-5 z-20 rounded-xl border-2 border-slate-400 bg-slate-800/70 px-3 py-1 font-mono-tech text-xs font-extrabold tracking-widest text-slate-200 backdrop-blur-md"
        >
          SKIP →
        </motion.div>
      )}

      <div className="studio-plinth keep-light-photo relative h-44 w-full overflow-hidden rounded-2xl p-3">
        <img
          src={imgSrc}
          alt={item.name}
          width={280}
          height={176}
          decoding="async"
          onError={() => {
            if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
          }}
          className="h-full w-full object-contain pointer-events-none select-none"
        />
        <span
          className={`font-mono-tech absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9.5px] font-bold ${
            isFrozen
              ? "bg-[#05070C]/85 text-[#38BDF8]"
              : "bg-[#05070C]/85 text-[#E5B842]"
          }`}
        >
          {isFrozen ? <Snowflake className="h-3 w-3" /> : <Truck className="h-3 w-3" />}
          {isFrozen ? "50 KM FROZEN" : "PAN-INDIA"}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span>{item.brandName || item.categoryName}</span>
          <span className="font-mono-tech">{item.packSize}</span>
        </div>
        <h3 className="font-display text-base font-bold leading-snug text-white line-clamp-2 min-h-[2.6rem]">
          {item.name}
        </h3>
        <div className="flex items-center justify-between pt-1">
          <div>
            {effectivePrice !== null ? (
              <div className="font-mono-tech text-xl font-extrabold text-[#E5B842]">
                {formatPaiseToInr(effectivePrice)}
              </div>
            ) : (
              <div className="text-xs font-bold text-slate-300">Trade Quote</div>
            )}
            <div className="text-[10px] text-slate-400">
              {frozenBlocked
                ? `Outside 50 km (${activeDelivery?.pincode})`
                : `MOQ ${item.minOrderQty} ${item.unit}`}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSkip}
              aria-label="Skip item"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {purchasable && !frozenBlocked ? (
              <button
                type="button"
                onClick={onAdd}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-br from-[#F3CA52] to-[#C8971C] px-4 text-xs font-extrabold text-[#05070C] keep-dark-ink cursor-pointer"
              >
                <ShoppingBag className="h-3.5 w-3.5 keep-dark-ink" />
                Add
              </button>
            ) : (
              <Link
                to={`/products/${item.slug}`}
                className="inline-flex h-10 items-center rounded-xl border border-white/20 px-3 text-xs font-bold text-white"
              >
                Specs
              </Link>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function SpatialProductCoverflow({
  items,
  activeDelivery,
}: SpatialProductCoverflowProps) {
  const { addToCart } = useCart();
  const [mode, setMode] = useState<ShowcaseMode>("stage3d");
  const [activeIndex, setActiveIndex] = useState(0);
  const [deckIndex, setDeckIndex] = useState(0);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [deckStatus, setDeckStatus] = useState<string | null>(null);

  useEffect(() => {
    setActiveIndex(0);
    setDeckIndex(0);
  }, [items]);

  if (items.length === 0) return null;

  const safeIndex = Math.min(activeIndex, items.length - 1);
  const currentItem = items[safeIndex]!;
  const isFrozenCurrent = currentItem.fulfilmentType === "LOCAL_FROZEN";

  const stepStage = (delta: number) => {
    triggerHapticTap("light");
    setActiveIndex((prev) => (prev + delta + items.length) % items.length);
  };

  const quickAdd = async (item: CatalogPreviewItem, qty: number) => {
    triggerHapticTap("medium");
    setAddingId(`${item.id}:${qty}`);
    try {
      await addToCart(item.id, qty, false);
      setAddedId(`${item.id}:${qty}`);
      setDeckStatus(`Added ${qty}× ${item.name} to cart`);
      window.setTimeout(() => {
        setAddedId((prev) => (prev === `${item.id}:${qty}` ? null : prev));
      }, 1500);
    } catch {
      // handled cleanly via CartContext
    } finally {
      setAddingId(null);
    }
  };

  const deckItems = items.slice(deckIndex, deckIndex + 3);

  return (
    <div className="min-w-0 space-y-4 overflow-hidden">
      {/* Mode Switcher Bar — Morphing Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl border border-white/12 bg-[#0B101C]/90 p-1 backdrop-blur-xl">
          {(
            [
              { key: "stage3d", label: "3D Stage", icon: Sparkles },
              { key: "swipe", label: "Swipe Deck", icon: Zap },
              { key: "matrix", label: "Matrix", icon: LayoutGrid },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  triggerHapticTap("light");
                  setMode(tab.key);
                }}
                className={`relative inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  active ? "text-[#05070C] keep-dark-ink" : "text-slate-300 hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="stage-view-pill"
                    transition={{ type: "spring", stiffness: 450, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-br from-[#F3CA52] to-[#C8971C] shadow-sm"
                  />
                )}
                <Icon className={`relative z-10 h-3.5 w-3.5 ${active ? "keep-dark-ink" : ""}`} />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="font-mono-tech text-[10.5px] font-bold text-slate-400">
          {mode === "stage3d"
            ? `${safeIndex + 1} / ${items.length} SPATIAL`
            : mode === "swipe"
              ? `${Math.min(deckIndex + 1, items.length)} / ${items.length} DECK`
              : `${items.length} ITEMS`}
        </span>
      </div>

      {/* MODE 1: 3D Perspective Spatial Coverflow Stage */}
      {mode === "stage3d" && (
        <div className="relative overflow-hidden rounded-[28px] border border-white/12 bg-gradient-to-b from-[#0C1220] via-[#080D18] to-[#05070C] px-3 py-5 sm:px-6 sm:py-7 shadow-[0_24px_64px_-20px_rgba(0,0,0,0.85)]">
          {/* Ambient dynamic zone backlight */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 top-1/2 h-56 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[75px] transition-colors duration-500 ${
              isFrozenCurrent ? "bg-[#38BDF8]/18" : "bg-[#E5B842]/18"
            }`}
          />

          {/* 3D Perspective Arc Track */}
          <div
            className="relative mx-auto flex h-[340px] sm:h-[365px] max-w-4xl items-center justify-center"
            style={{ perspective: "1200px" }}
          >
            {items.map((item, idx) => {
              let offset = idx - safeIndex;
              if (offset > items.length / 2) offset -= items.length;
              if (offset < -items.length / 2) offset += items.length;

              if (Math.abs(offset) > 2) return null;

              const isCenter = offset === 0;
              const isFrozen = item.fulfilmentType === "LOCAL_FROZEN";
              const fallback = getFallbackImg(isFrozen);
              const effPrice = item.promoPricePaise ?? item.retailPricePaise;
              const slabs =
                item.bulkSlabs && item.bulkSlabs.length > 1
                  ? item.bulkSlabs.slice(0, 2)
                  : [];
              const purchasable =
                item.pricingStatus === "CONFIGURED" &&
                effPrice !== null &&
                item.stockStatus === "IN_STOCK" &&
                !item.isTemporarilyUnavailable;

              return (
                <motion.div
                  key={item.id}
                  onClick={() => {
                    if (!isCenter) setActiveIndex(idx);
                  }}
                  animate={{
                    x: offset * 155,
                    scale: isCenter ? 1 : Math.abs(offset) === 1 ? 0.84 : 0.7,
                    rotateY: offset * -20,
                    zIndex: 30 - Math.abs(offset) * 10,
                    opacity: isCenter ? 1 : Math.abs(offset) === 1 ? 0.58 : 0.25,
                  }}
                  transition={{ type: "spring", stiffness: 320, damping: 28 }}
                  drag={isCenter ? "x" : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.22}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -45) stepStage(1);
                    else if (info.offset.x > 45) stepStage(-1);
                  }}
                  className={`absolute w-[248px] sm:w-[290px] overflow-hidden rounded-[24px] border p-3 text-white shadow-2xl ${
                    isCenter
                      ? isFrozen
                        ? "border-[#38BDF8]/45 bg-[#0E182B]/95 cursor-grab active:cursor-grabbing"
                        : "border-[#E5B842]/45 bg-[#121622]/95 cursor-grab active:cursor-grabbing"
                      : "border-white/10 bg-[#0B101C]/90 cursor-pointer"
                  }`}
                >
                  <div className="studio-plinth keep-light-photo relative h-36 sm:h-40 w-full overflow-hidden rounded-2xl p-2.5">
                    <Link
                      to={`/products/${item.slug}`}
                      onClick={(e) => {
                        if (!isCenter) e.preventDefault();
                      }}
                      className="block h-full w-full"
                    >
                      <img
                        src={item.imageUrl || fallback}
                        alt={item.name}
                        width={280}
                        height={160}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-contain transition duration-300"
                      />
                    </Link>
                    <span
                      className={`font-mono-tech pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        isFrozen
                          ? "bg-[#05070C]/85 text-[#38BDF8]"
                          : "bg-[#05070C]/85 text-[#E5B842]"
                      }`}
                    >
                      {isFrozen ? (
                        <Snowflake className="h-2.5 w-2.5" />
                      ) : (
                        <Truck className="h-2.5 w-2.5" />
                      )}
                      {isFrozen ? "50 KM" : "INDIA"}
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                      <span className="truncate">{item.brandName || item.categoryName}</span>
                      <span className="font-mono-tech shrink-0">{item.packSize}</span>
                    </div>

                    <Link
                      to={`/products/${item.slug}`}
                      className="block font-display text-sm font-bold leading-snug text-white hover:text-[#E5B842] line-clamp-2 min-h-[2.4rem]"
                    >
                      {item.name}
                    </Link>

                    {/* Real Slab Controls */}
                    {isCenter && purchasable && slabs.length > 1 ? (
                      <div className="space-y-1.5 pt-0.5">
                        {slabs.map((slab) => {
                          const sPrice = slab.promoPricePaise ?? slab.unitPricePaise;
                          const k = `${item.id}:${slab.minQty}`;
                          const isAdding = addingId === k;
                          const isDone = addedId === k;
                          return (
                            <div
                              key={slab.minQty}
                              className="flex items-center justify-between rounded-xl bg-white/[0.06] px-2.5 py-1.5"
                            >
                              <span className="font-mono-tech text-[11px] font-bold text-slate-200">
                                {formatPaiseToInr(sPrice)}
                                <span className="text-slate-400"> · {slab.minQty}+</span>
                              </span>
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.92 }}
                                disabled={isAdding}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void quickAdd(item, slab.minQty);
                                }}
                                className={`rounded-lg px-2.5 py-1 text-[10.5px] font-extrabold cursor-pointer ${
                                  isDone
                                    ? "bg-emerald-600 text-white"
                                    : slab.minQty > 1
                                      ? "bg-gradient-to-br from-[#F3CA52] to-[#C8971C] text-[#05070C] keep-dark-ink"
                                      : "bg-white/15 text-white"
                                }`}
                              >
                                {isDone ? "Added" : isAdding ? "..." : `Add ${slab.minQty}`}
                              </motion.button>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-mono-tech text-base font-extrabold text-[#E5B842]">
                          {effPrice !== null ? formatPaiseToInr(effPrice) : "Trade Quote"}
                        </span>
                        {isCenter && purchasable ? (
                          <motion.button
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            disabled={addingId === `${item.id}:${Math.max(1, item.minOrderQty)}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              void quickAdd(item, Math.max(1, item.minOrderQty));
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-br from-[#F3CA52] to-[#C8971C] px-3 py-1.5 text-[11px] font-extrabold text-[#05070C] keep-dark-ink cursor-pointer"
                          >
                            {addedId === `${item.id}:${Math.max(1, item.minOrderQty)}` ? (
                              <>
                                <Check className="h-3 w-3 keep-dark-ink" />
                                Added
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="h-3 w-3 keep-dark-ink" />
                                Add
                              </>
                            )}
                          </motion.button>
                        ) : (
                          <Link
                            to={`/products/${item.slug}`}
                            className="text-[11px] font-bold text-slate-300 underline"
                          >
                            Inspect
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* 3D Carousel Nav + Indicators */}
          <div className="relative z-40 mt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => stepStage(-1)}
              aria-label="Previous 3D item"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white hover:border-[#E5B842] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-0.5">
              {items.map((it, idx) => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Focus ${it.name}`}
                  className="inline-flex min-h-[28px] min-w-[28px] items-center justify-center cursor-pointer"
                >
                  <span
                    className={`h-1.5 rounded-full transition-all ${
                      idx === safeIndex
                        ? "w-6 bg-[#E5B842]"
                        : "w-1.5 bg-white/25 hover:bg-white/50"
                    }`}
                  />
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => stepStage(1)}
              aria-label="Next 3D item"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-white hover:border-[#E5B842] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* MODE 2: Swipe-to-Stock Gesture Deck */}
      {mode === "swipe" && (
        <div className="rounded-[28px] border border-white/12 bg-gradient-to-b from-[#0C1220] to-[#05070C] p-4 sm:p-6">
          <div className="mb-3 flex items-center justify-between text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Layers className="h-3.5 w-3.5 text-[#E5B842]" />
              Drag right to quick-add · Drag left to skip
            </span>
            {deckStatus && (
              <span className="font-mono-tech text-[10.5px] font-bold text-emerald-400">
                {deckStatus}
              </span>
            )}
          </div>

          {deckItems.length === 0 ? (
            <div className="flex h-[350px] flex-col items-center justify-center space-y-3 text-center text-white">
              <Check className="h-10 w-10 text-emerald-400" />
              <div className="font-display text-lg font-bold">
                Deck Completed
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeckIndex(0);
                  setDeckStatus(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5B842] px-4 py-2 text-xs font-extrabold text-[#05070C] keep-dark-ink cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 keep-dark-ink" />
                Reload Stack
              </button>
            </div>
          ) : (
            <div className="relative h-[375px] w-full">
              <AnimatePresence>
                {deckItems
                  .slice()
                  .reverse()
                  .map((item, revIdx) => {
                    const depth = deckItems.length - 1 - revIdx;
                    return (
                      <SwipeDeckCard
                        key={item.id}
                        item={item}
                        isTop={depth === 0}
                        depth={depth}
                        activeDelivery={activeDelivery}
                        onSkip={() => setDeckIndex((i) => i + 1)}
                        onAdd={() => {
                          void quickAdd(item, Math.max(1, item.minOrderQty));
                          setDeckIndex((i) => i + 1);
                        }}
                      />
                    );
                  })}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}

      {/* MODE 3: Classic Fast 2-Column Matrix */}
      {mode === "matrix" && (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
          {items.map((item) => (
            <ProductPreviewCard
              key={item.id}
              item={item}
              activeDelivery={activeDelivery}
            />
          ))}
        </div>
      )}
    </div>
  );
}
