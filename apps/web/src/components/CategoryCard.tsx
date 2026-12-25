import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Snowflake, Truck } from "lucide-react";
import type { CategorySummary } from "@rais/shared";

interface CategoryCardProps {
  category: CategorySummary;
}

export function CategoryCard({ category }: CategoryCardProps) {
  const isFrozen = category.fulfilmentType === "LOCAL_FROZEN";
  const fallbackImg = isFrozen
    ? "/assets/placeholders/frozen-coldchain-view.svg"
    : "/assets/placeholders/packaging-spec-view.svg";
  const [imgSrc, setImgSrc] = useState(category.imageUrl || fallbackImg);

  return (
    <Link
      to={`/categories/${category.slug}`}
      className="card-3d group flex flex-col overflow-hidden rounded-2xl border border-[#EAE9E4] bg-white hover:border-[#070A11]/35"
    >
      <div className="relative aspect-[4/3] sm:aspect-square w-full overflow-hidden bg-gradient-to-b from-[#FFFFFF] to-[#F7F7F5]">
        <img
          src={imgSrc}
          alt={category.name}
          width={320}
          height={320}
          loading="lazy"
          decoding="async"
          onError={() => {
            if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
          }}
          className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-[1.07]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070A11]/45 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition-opacity" />

        <span
          className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-md shadow-xs ${
            isFrozen
              ? "bg-[#070A11]/85 text-[#38BDF8] ring-1 ring-[#38BDF8]/40"
              : "bg-[#070A11]/85 text-[#E5B842] ring-1 ring-[#E5B842]/40"
          }`}
        >
          {isFrozen ? (
            <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
          ) : (
            <Truck className="h-2.5 w-2.5" aria-hidden="true" />
          )}
          {isFrozen ? "50 km Frozen" : "Pan-India"}
        </span>

        <span className="absolute bottom-2 right-2 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-extrabold text-[#070A11] shadow-xs backdrop-blur-sm">
          {category.productCount} SKUs
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-3.5 text-left">
        <div>
          <h3 className="text-xs sm:text-sm font-extrabold leading-snug text-[#171717] group-hover:text-[#B98916] transition-colors">
            {category.name}
          </h3>
          <p className="mt-1 hidden sm:block line-clamp-2 text-[11px] leading-relaxed text-[#737373]">
            {category.description}
          </p>
        </div>

        <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-[#737373] group-hover:text-[#070A11] transition-colors">
          <span className="truncate">Shop Collection</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#070A11] transition-transform duration-300 group-hover:translate-x-1" />
        </div>
      </div>
    </Link>
  );
}
