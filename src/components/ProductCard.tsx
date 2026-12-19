import { useState } from "react";
import { Check, Heart, ShoppingBag, Tag } from "lucide-react";
import { ProductItem } from "../data/products";
import { formatPrice } from "../config/store";

interface ProductCardProps {
  product: ProductItem;
  onAddToBag?: (product: ProductItem, size: string) => void;
  onInspect: (product: ProductItem, selectedSize: string) => void;
}

export function ProductCard({ product, onAddToBag, onInspect }: ProductCardProps) {
  const [selectedSize, setSelectedSize] = useState<string>(product.sizes[1] ?? product.sizes[0]);
  const [wishlisted, setWishlisted] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [imgError, setImgError] = useState(false);

  const hasDiscount =
    typeof product.compareAtPrice === "number" && product.compareAtPrice > product.price;

  function handleAddToCart() {
    onAddToBag?.(product, selectedSize);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  }

  return (
    <article className="group flex flex-col bg-transparent min-w-0 h-full">
      {/* Studio Image */}
      <button
        type="button"
        onClick={() => onInspect(product, selectedSize)}
        aria-label={`View details for ${product.name}`}
        className="relative aspect-[3/4] w-full bg-[#F8F6EE] overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4A2D1D]"
      >
        {!imgError ? (
          <img
            src={product.image}
            alt={`${product.name} in ${product.colorway}`}
            width={760}
            height={1018}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#F8F6EE] text-[#4A2D1D]/70">
            <img
              src="/assets/optimized/logo_monogram.webp"
              alt=""
              width={48}
              height={48}
              loading="lazy"
              decoding="async"
              className="w-12 h-12 mb-3 opacity-80"
            />
            <span className="text-sm font-medium">{product.name}</span>
          </div>
        )}
      </button>

      {/* Product Details */}
      <div className="pt-2.5 flex-1 flex flex-col gap-1 min-w-0">
        {/* Title & Favorite Toggle */}
        <div className="flex items-start justify-between gap-2 min-w-0">
          <button
            type="button"
            onClick={() => onInspect(product, selectedSize)}
            className="text-left text-[13px] leading-snug font-medium text-[#4A2D1D] hover:underline underline-offset-4 truncate cursor-pointer min-w-0"
          >
            {product.name}
          </button>
          <button
            type="button"
            onClick={() => setWishlisted((prev) => !prev)}
            aria-label={
              wishlisted
                ? `Remove ${product.name} from favorites`
                : `Save ${product.name} to favorites`
            }
            aria-pressed={wishlisted}
            className="shrink-0 p-0.5 -mr-0.5 text-[#4A2D1D] hover:opacity-70 transition-opacity cursor-pointer"
          >
            <Heart
              className={`w-4 h-4 ${wishlisted ? "fill-[#4A2D1D] text-[#4A2D1D]" : ""}`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        </div>

        {/* Price Row */}
        <div className="flex items-baseline gap-2 flex-wrap tabular-nums">
          <span
            className={`text-[14px] font-semibold leading-tight ${
              hasDiscount ? "text-[#7A1E24]" : "text-[#4A2D1D]"
            }`}
          >
            {formatPrice(product.price)}.00
          </span>
          {hasDiscount && product.compareAtPrice && (
            <span className="text-[12px] text-[#4A2D1D]/55 line-through leading-tight">
              {formatPrice(product.compareAtPrice)}.00
            </span>
          )}
        </div>

        {/* Optional Promo Code Line */}
        {product.promoLabel && (
          <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7A1E24] leading-tight">
            <Tag className="w-3 h-3 fill-[#7A1E24] text-[#7A1E24] shrink-0" aria-hidden="true" />
            <span>{product.promoLabel}</span>
          </p>
        )}

        {/* Size Selector */}
        <div
          className="flex flex-wrap items-center gap-1.5 pt-1.5"
          role="group"
          aria-label={`Select size for ${product.name}`}
        >
          {product.sizes.map((size) => {
            const active = selectedSize === size;
            return (
              <button
                key={size}
                type="button"
                onClick={() => setSelectedSize(size)}
                aria-pressed={active}
                className={`min-w-[30px] h-7 px-2 text-[11px] font-medium border transition-colors duration-150 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A2D1D] ${
                  active
                    ? "bg-[#4A2D1D] border-[#4A2D1D] text-[#FEFEFE]"
                    : "bg-transparent border-[#4A2D1D]/20 text-[#4A2D1D]/80 hover:border-[#4A2D1D] hover:text-[#4A2D1D]"
                }`}
              >
                {size}
              </button>
            );
          })}
        </div>

        {/* Add to Cart Button */}
        <div className="mt-auto pt-2.5 w-full">
          <button
            type="button"
            onClick={handleAddToCart}
            aria-label={`Add ${product.name} to cart`}
            className={`w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold tracking-wide transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A2D1D] focus-visible:ring-offset-2 ${
              justAdded
                ? "bg-[#FED5E6] text-[#4A2D1D]"
                : "bg-[#4A2D1D] text-[#FEFEFE] hover:bg-[#382115]"
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Added</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Add to Cart</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
