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
      className="group flex flex-col overflow-hidden rounded-xl border border-[#EAE9E4] bg-white transition hover:border-[#070A11]/40 hover:shadow-md"
    >
      <div className="relative aspect-square w-full overflow-hidden bg-[#F7F7F5]">
        <img
          src={imgSrc}
          alt={category.name}
          loading="lazy"
          onError={() => {
            if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
          }}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
        />
        <span
          className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
            isFrozen
              ? "bg-[#070A11]/85 text-[#38BDF8]"
              : "bg-[#070A11]/85 text-[#E5B842]"
          }`}
        >
          {isFrozen ? (
            <Snowflake className="h-2.5 w-2.5" aria-hidden="true" />
          ) : (
            <Truck className="h-2.5 w-2.5" aria-hidden="true" />
          )}
          {isFrozen ? "50 km Local" : "Pan-India"}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5 text-center sm:text-left">
        <div>
          <h3 className="text-xs sm:text-sm font-bold leading-snug text-[#171717] group-hover:text-[#C59824] transition-colors">
            {category.name}
          </h3>
          <p className="mt-1 hidden sm:block line-clamp-2 text-[11px] leading-relaxed text-[#737373]">
            {category.description}
          </p>
        </div>

        <div className="mt-2.5 flex items-center justify-center sm:justify-between text-[11px] font-semibold text-[#737373]">
          <span>
            {category.productCount}{" "}
            {category.productCount === 1 ? "Product" : "Products"}
          </span>
          <ArrowRight className="hidden sm:inline h-3.5 w-3.5 text-[#171717] transition-transform group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
}
