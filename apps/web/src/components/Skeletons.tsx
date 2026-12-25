/** Reusable layout-matched shimmer skeleton components for RAIS storefront routes. */

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-bar ${className}`} />;
}

export function ProductCardSkeleton({
  layout = "grid",
}: {
  layout?: "grid" | "list";
}) {
  if (layout === "list") {
    return (
      <div
        aria-hidden="true"
        className="flex flex-row items-stretch overflow-hidden rounded-2xl border border-black/5 bg-white p-2.5 sm:p-3 gap-3.5 shadow-xs"
      >
        <SkeletonBlock className="h-24 w-24 sm:h-28 sm:w-32 shrink-0 rounded-xl" />
        <div className="flex flex-1 flex-col justify-between py-1">
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-20 rounded-md" />
            <SkeletonBlock className="h-4 w-3/4 rounded-md" />
            <SkeletonBlock className="h-3 w-1/3 rounded-md" />
          </div>
          <div className="flex items-center justify-between gap-2 pt-2">
            <SkeletonBlock className="h-5 w-20 rounded-md" />
            <SkeletonBlock className="h-9 w-24 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-xs"
    >
      <SkeletonBlock className="m-2 mb-0 aspect-[5/4] rounded-xl" />
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-2.5 sm:p-3.5">
        <div className="space-y-1.5">
          <SkeletonBlock className="h-3 w-20 rounded-md" />
          <SkeletonBlock className="h-4 w-full rounded-md" />
          <SkeletonBlock className="h-4 w-2/3 rounded-md" />
          <SkeletonBlock className="h-3 w-24 rounded-md" />
        </div>
        <div className="space-y-2 pt-1">
          <SkeletonBlock className="h-5 w-20 rounded-md" />
          <SkeletonBlock className="h-9 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function CatalogGridSkeleton({
  count = 6,
  viewMode = "grid",
}: {
  count?: number;
  viewMode?: "grid" | "list";
}) {
  return (
    <div
      aria-hidden="true"
      className={
        viewMode === "list"
          ? "grid grid-cols-1 gap-3.5"
          : "grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-3"
      }
    >
      {Array.from({ length: count }).map((_, idx) => (
        <ProductCardSkeleton key={idx} layout={viewMode} />
      ))}
    </div>
  );
}

export function SpotlightStageSkeleton() {
  return (
    <section aria-hidden="true" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-2">
          <SkeletonBlock className="h-3 w-36 rounded-md" />
          <SkeletonBlock className="h-7 w-64 rounded-xl" />
        </div>
        <SkeletonBlock className="h-10 w-64 rounded-2xl" />
      </div>
      <div className="h-[460px] rounded-[28px] border border-white/10 bg-[#0A0F1B]/80 p-5 sm:p-6 flex flex-col justify-between overflow-hidden">
        <div className="flex items-center justify-between">
          <SkeletonBlock className="h-6 w-36 rounded-full" />
          <SkeletonBlock className="h-8 w-20 rounded-full" />
        </div>
        <div className="flex items-center justify-center gap-4 py-4">
          <SkeletonBlock className="hidden sm:block h-64 w-56 rounded-3xl opacity-45" />
          <SkeletonBlock className="h-72 w-64 sm:w-72 rounded-3xl" />
          <SkeletonBlock className="hidden sm:block h-64 w-56 rounded-3xl opacity-45" />
        </div>
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-2 w-6 rounded-full" />
          ))}
        </div>
      </div>
    </section>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-8 pb-20 md:pb-8"
    >
      <SkeletonBlock className="h-4 w-72 max-w-full rounded-md" />
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6 space-y-3.5">
          <SkeletonBlock className="aspect-square w-full rounded-[24px]" />
          <div className="flex gap-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonBlock key={i} className="h-16 w-16 rounded-xl" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-6 rounded-3xl border border-black/5 bg-white p-5 sm:p-7 space-y-5 shadow-xs">
          <div className="space-y-2">
            <SkeletonBlock className="h-4 w-28 rounded-full" />
            <SkeletonBlock className="h-8 w-5/6 rounded-xl" />
            <SkeletonBlock className="h-4 w-1/2 rounded-md" />
          </div>
          <SkeletonBlock className="h-20 w-full rounded-2xl" />
          <SkeletonBlock className="h-24 w-full rounded-2xl" />
          <div className="flex gap-3">
            <SkeletonBlock className="h-12 w-32 rounded-xl" />
            <SkeletonBlock className="h-12 flex-1 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function CartPageSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="grid gap-6 lg:grid-cols-12 lg:items-start"
    >
      <div className="lg:col-span-8 space-y-6">
        <div className="rounded-3xl border border-black/5 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <SkeletonBlock className="h-5 w-48 rounded-md" />
            <SkeletonBlock className="h-7 w-28 rounded-full" />
          </div>
          {[0, 1].map((row) => (
            <div
              key={row}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2"
            >
              <div className="flex items-start gap-3.5 flex-1">
                <SkeletonBlock className="h-20 w-24 shrink-0 rounded-xl" />
                <div className="space-y-2 flex-1">
                  <SkeletonBlock className="h-4 w-2/3 rounded-md" />
                  <SkeletonBlock className="h-3 w-1/2 rounded-md" />
                  <SkeletonBlock className="h-3 w-1/3 rounded-md" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <SkeletonBlock className="h-10 w-28 rounded-xl" />
                <SkeletonBlock className="h-5 w-16 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="lg:col-span-4 rounded-2xl border border-black/5 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
        <SkeletonBlock className="h-6 w-36 rounded-md" />
        <SkeletonBlock className="h-10 w-full rounded-xl" />
        <SkeletonBlock className="h-28 w-full rounded-xl" />
        <SkeletonBlock className="h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function CheckoutPageSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6"
    >
      <SkeletonBlock className="h-10 w-64 rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-5">
          <div className="rounded-3xl border border-black/5 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
            <SkeletonBlock className="h-5 w-48 rounded-md" />
            <div className="grid gap-3 sm:grid-cols-2">
              <SkeletonBlock className="h-28 rounded-2xl" />
              <SkeletonBlock className="h-28 rounded-2xl" />
            </div>
          </div>
          <div className="rounded-3xl border border-black/5 bg-white p-5 sm:p-6 space-y-3 shadow-xs">
            <SkeletonBlock className="h-5 w-40 rounded-md" />
            <SkeletonBlock className="h-16 w-full rounded-2xl" />
            <SkeletonBlock className="h-16 w-full rounded-2xl" />
          </div>
        </div>
        <div className="lg:col-span-4 rounded-3xl border border-black/5 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
          <SkeletonBlock className="h-6 w-36 rounded-md" />
          <SkeletonBlock className="h-32 w-full rounded-2xl" />
          <SkeletonBlock className="h-12 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function OrdersListSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6"
    >
      <SkeletonBlock className="h-28 w-full rounded-2xl" />
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-black/5 bg-white p-5 sm:p-6 space-y-3 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SkeletonBlock className="h-5 w-44 rounded-md" />
              <SkeletonBlock className="h-6 w-28 rounded-full" />
            </div>
            <SkeletonBlock className="h-4 w-72 max-w-full rounded-md" />
            <div className="flex items-center justify-between pt-2">
              <SkeletonBlock className="h-5 w-24 rounded-md" />
              <SkeletonBlock className="h-9 w-28 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OrderDetailSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-6"
    >
      <SkeletonBlock className="h-24 w-full rounded-2xl" />
      <div className="rounded-3xl border border-black/5 bg-white p-5 sm:p-6 space-y-4 shadow-xs">
        <SkeletonBlock className="h-5 w-48 rounded-md" />
        <SkeletonBlock className="h-16 w-full rounded-2xl" />
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <SkeletonBlock className="lg:col-span-8 h-64 rounded-3xl" />
        <SkeletonBlock className="lg:col-span-4 h-64 rounded-3xl" />
      </div>
    </div>
  );
}

export function AccountPageSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-7xl px-4 sm:px-6 pt-6 sm:pt-8 space-y-8"
    >
      <SkeletonBlock className="h-32 w-full rounded-3xl" />
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-3xl border border-black/5 bg-white p-6 space-y-4 shadow-xs">
          <SkeletonBlock className="h-6 w-40 rounded-md" />
          <SkeletonBlock className="h-10 w-full rounded-xl" />
          <SkeletonBlock className="h-10 w-full rounded-xl" />
          <SkeletonBlock className="h-10 w-full rounded-xl" />
        </div>
        <div className="lg:col-span-7 rounded-3xl border border-black/5 bg-white p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-6 w-48 rounded-md" />
            <SkeletonBlock className="h-10 w-28 rounded-xl" />
          </div>
          <SkeletonBlock className="h-24 w-full rounded-2xl" />
          <SkeletonBlock className="h-24 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

export function WholesalePageSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-3xl border border-black/5 bg-white p-6 sm:p-8 space-y-4 shadow-xs"
    >
      <SkeletonBlock className="h-6 w-56 rounded-md" />
      <div className="grid gap-4 sm:grid-cols-2">
        <SkeletonBlock className="h-11 rounded-xl" />
        <SkeletonBlock className="h-11 rounded-xl" />
        <SkeletonBlock className="h-11 rounded-xl" />
        <SkeletonBlock className="h-11 rounded-xl" />
      </div>
      <SkeletonBlock className="h-12 w-48 rounded-xl" />
    </div>
  );
}

export function SearchSuggestSkeleton() {
  return (
    <div aria-hidden="true" className="space-y-2.5 py-2">
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE9E4] px-3.5 py-2.5"
        >
          <div className="flex-1 space-y-1.5">
            <SkeletonBlock className="h-3.5 w-2/3 rounded-md" />
            <SkeletonBlock className="h-3 w-1/3 rounded-md" />
          </div>
          <SkeletonBlock className="h-4 w-16 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function RouteFallbackSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto max-w-7xl space-y-6 px-3.5 py-6 sm:px-6"
    >
      <SkeletonBlock className="h-28 w-full rounded-3xl" />
      <CatalogGridSkeleton count={4} />
    </div>
  );
}
