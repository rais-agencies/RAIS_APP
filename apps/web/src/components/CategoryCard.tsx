import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Package, Snowflake } from "lucide-react";
import type { CategorySummary } from "@rais/shared";

interface CategoryCardProps {
  category: CategorySummary;
  isSelected?: boolean;
  onSelect?: (slug: string) => void;
}

export function CategoryCard({
  category,
  isSelected = false,
  onSelect,
}: CategoryCardProps) {
  const isFrozen = category.fulfilmentType === "LOCAL_FROZEN";
  const fallbackImg = isFrozen
    ? "/assets/placeholders/frozen-coldchain-view.svg"
    : "/assets/placeholders/packaging-spec-view.svg";
  const [imgSrc, setImgSrc] = useState(category.imageUrl || fallbackImg);

  const content = (
    <>
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
        <img
          src={imgSrc}
          alt={category.name}
          loading="lazy"
          onError={() => {
            if (imgSrc !== fallbackImg) setImgSrc(fallbackImg);
          }}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
        <span
          className={`absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
            isFrozen
              ? "bg-[#070A11]/85 text-[#38BDF8] ring-1 ring-[#38BDF8]/40"
              : "bg-[#070A11]/85 text-[#E5B842] ring-1 ring-[#E5B842]/40"
          }`}
        >
          {isFrozen ? (
            <Snowflake className="h-3 w-3" aria-hidden="true" />
          ) : (
            <Package className="h-3 w-3" aria-hidden="true" />
          )}
          {isFrozen ? "50 km Rayachoty" : "Pan-India"}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3
            className={`text-sm font-bold leading-snug ${
              isSelected ? "text-white" : "text-[#070A11]"
            }`}
          >
            {category.name}
          </h3>
          <p
            className={`mt-1 line-clamp-2 text-xs leading-relaxed ${
              isSelected ? "text-slate-300" : "text-slate-600"
            }`}
          >
            {category.description}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs font-semibold">
          <span className={isSelected ? "text-[#E5B842]" : "text-slate-500"}>
            {category.productCount} {category.productCount === 1 ? "SKU" : "SKUs"}
          </span>
          <span
            className={`inline-flex items-center gap-1 ${
              isSelected ? "text-[#38BDF8]" : "text-[#070A11]"
            }`}
          >
            {onSelect ? (isSelected ? "Clear filter" : "Filter") : "Browse"}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </>
  );

  const sharedClass = `group flex flex-col overflow-hidden rounded-2xl border text-left transition ${
    isSelected
      ? "border-[#070A11] bg-[#070A11] text-white shadow-md"
      : "border-slate-200 bg-white hover:border-[#E5B842] hover:shadow-sm"
  }`;

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(isSelected ? "" : category.slug)}
        className={`${sharedClass} cursor-pointer`}
      >
        {content}
      </button>
    );
  }

  return (
    <Link to={`/categories/${category.slug}`} className={sharedClass}>
      {content}
    </Link>
  );
}
