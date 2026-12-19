import { LATEST_PRODUCTS, ProductItem } from "../data/products";
import { FadeIn } from "./FadeIn";
import { ProductCard } from "./ProductCard";

interface ProductsSectionProps {
  products?: ProductItem[];
  onAddToBag: (product: ProductItem, size: string) => void;
  onInspectProduct: (product: ProductItem, selectedSize: string) => void;
}

export function ProductsSection({
  products = LATEST_PRODUCTS,
  onAddToBag,
  onInspectProduct,
}: ProductsSectionProps) {
  return (
    <section id="products" className="py-16 md:py-24 bg-[#FEFEFE]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <FadeIn className="flex flex-col items-center text-center gap-2.5 pb-8 border-b border-[#4A2D1D]/12">
          <h2 className="font-display text-3xl md:text-4xl text-[#4A2D1D]">
            New Arrivals
          </h2>

          <div className="flex items-center justify-center gap-4 text-xs text-[#4A2D1D]/70 tabular-nums">
            <span>
              Showing {products.length} {products.length === 1 ? "piece" : "pieces"}
            </span>
          </div>
        </FadeIn>

        {/* Product Grid */}
        <div className="pt-8 grid grid-cols-2 lg:grid-cols-4 gap-x-3 gap-y-8 sm:gap-x-3.5 sm:gap-y-10">
          {products.map((product, index) => (
            <FadeIn key={product.id} delay={index * 0.05} className="flex flex-col min-w-0 [&>article]:w-full">
              <ProductCard
                product={product}
                onAddToBag={onAddToBag}
                onInspect={onInspectProduct}
              />
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  );
}
