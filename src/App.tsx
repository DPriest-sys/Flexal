import { useCallback, useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { Navbar } from "./components/Navbar";
import { HeroSection } from "./components/HeroSection";
import { ProductsSection } from "./components/ProductsSection";
import { MissionSection } from "./components/MissionSection";
import { ContactSection } from "./components/ContactSection";
import { Footer } from "./components/Footer";
import { BagDrawer, BagLineItem } from "./components/BagDrawer";
import { ProductModal } from "./components/ProductModal";
import { AuthModal } from "./components/AuthModal";
import { AdminPage } from "./components/AdminPage";
import {
  AuthUser,
  isAdminEmail,
  requiresTotpMfa,
  resolveUserRole,
} from "./config/auth";
import { LATEST_PRODUCTS, ProductItem } from "./data/products";
import { fetchStoreProducts } from "./lib/storefrontApi";
import { supabase } from "./lib/supabase";

export default function App() {
  const [products, setProducts] = useState<ProductItem[]>(LATEST_PRODUCTS);
  const [bagItems, setBagItems] = useState<BagLineItem[]>([]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [mfaPendingEmail, setMfaPendingEmail] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"store" | "admin">("store");
  const [inspectedProduct, setInspectedProduct] = useState<{
    product: ProductItem;
    size: string;
  } | null>(null);

  const totalBagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const canAccessAdmin = Boolean(
    authUser && authUser.role === "admin" && isAdminVerified && isAdminEmail(authUser.email)
  );

  const refreshProducts = useCallback(async () => {
    const liveProducts = await fetchStoreProducts();
    setProducts(liveProducts);
    const byId = new Map(liveProducts.map((item) => [item.id, item]));
    setBagItems((prev) =>
      prev
        .filter((entry) => byId.has(entry.product.id))
        .map((entry) => ({ ...entry, product: byId.get(entry.product.id)! }))
    );
    setInspectedProduct((prev) => {
      if (!prev) return null;
      const updated = byId.get(prev.product.id);
      if (!updated) return null;
      return {
        product: updated,
        size: updated.sizes.includes(prev.size) ? prev.size : updated.sizes[0],
      };
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchStoreProducts().then((liveProducts) => {
      if (!cancelled) {
        setProducts(liveProducts);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;

    async function verifyCurrentSession() {
      if (!supabase) return;
      try {
        const { data, error } = await supabase.auth.getUser();
        if (cancelled) return;
        if (error || !data.user?.email) {
          setAuthUser(null);
          setIsAdminVerified(false);
          setMfaPendingEmail(null);
          setActiveView("store");
          return;
        }
        const email = data.user.email.trim().toLowerCase();

        // Only require Google Authenticator TOTP (aal2) for angelawest647@gmail.com
        if (requiresTotpMfa(email)) {
          const { data: aalData } =
            await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (cancelled) return;
          if (aalData?.currentLevel !== "aal2") {
            setAuthUser(null);
            setIsAdminVerified(false);
            setMfaPendingEmail(email);
            setActiveView("store");
            return;
          }
        }

        setMfaPendingEmail(null);
        const role = resolveUserRole(email);
        setAuthUser({ id: data.user.id, email, role });
        const verifiedAdmin = role === "admin" && isAdminEmail(email);
        setIsAdminVerified(verifiedAdmin);
        if (!verifiedAdmin) {
          setActiveView("store");
        }
      } catch {
        if (!cancelled) {
          setAuthUser(null);
          setIsAdminVerified(false);
          setMfaPendingEmail(null);
          setActiveView("store");
        }
      }
    }

    void verifyCurrentSession();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (cancelled) return;
      if (!session?.user?.email) {
        setAuthUser(null);
        setIsAdminVerified(false);
        setMfaPendingEmail(null);
        setActiveView("store");
        return;
      }
      void verifyCurrentSession();
    });

    return () => {
      cancelled = true;
      listener.subscription.unsubscribe();
    };
  }, []);

  function handleAuthenticated(user: AuthUser) {
    setMfaPendingEmail(null);
    setAuthUser(user);
    const verifiedAdmin = user.role === "admin" && isAdminEmail(user.email);
    setIsAdminVerified(verifiedAdmin);
    if (!verifiedAdmin) {
      setActiveView("store");
    }
  }

  async function handleSignOut() {
    setAuthUser(null);
    setIsAdminVerified(false);
    setMfaPendingEmail(null);
    setActiveView("store");
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Local auth state already cleared
      }
    }
  }

  function handleNavigateView(view: "store" | "admin") {
    if (view === "admin" && !canAccessAdmin) {
      setActiveView("store");
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleAddToBag(product: ProductItem, size: string) {
    setBagItems((prev) => {
      const existing = prev.find(
        (entry) => entry.product.id === product.id && entry.size === size
      );
      if (existing) {
        return prev.map((entry) =>
          entry.product.id === product.id && entry.size === size
            ? { ...entry, quantity: entry.quantity + 1 }
            : entry
        );
      }
      return [...prev, { product, size, quantity: 1 }];
    });
  }

  function handleUpdateQty(productId: string, size: string, delta: number) {
    setBagItems((prev) =>
      prev
        .map((entry) =>
          entry.product.id === productId && entry.size === size
            ? { ...entry, quantity: entry.quantity + delta }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  }

  function handleRemoveItem(productId: string, size: string) {
    setBagItems((prev) =>
      prev.filter((entry) => !(entry.product.id === productId && entry.size === size))
    );
  }

  function handleClearBag() {
    setBagItems([]);
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#F8F6EE] text-[#4A2D1D]">
        <Navbar
          bagCount={totalBagCount}
          user={authUser}
          isAdminVerified={canAccessAdmin}
          activeView={activeView}
          onOpenBag={() => setIsBagOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
          onNavigateView={handleNavigateView}
        />

        <main className="flex-1 flex flex-col">
          {canAccessAdmin && activeView === "admin" && authUser ? (
            <AdminPage
              adminEmail={authUser.email}
              onBackToStore={() => handleNavigateView("store")}
              onSignOut={() => void handleSignOut()}
              onProductsUpdated={() => void refreshProducts()}
            />
          ) : (
            <>
              <HeroSection />
              <ProductsSection
                products={products}
                onAddToBag={handleAddToBag}
                onInspectProduct={(product, size) => setInspectedProduct({ product, size })}
              />
              <MissionSection />
              <ContactSection />
            </>
          )}
        </main>

        <Footer />

        <BagDrawer
          isOpen={isBagOpen}
          items={bagItems}
          onClose={() => setIsBagOpen(false)}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onClearBag={handleClearBag}
        />

        <ProductModal
          product={inspectedProduct?.product ?? null}
          initialSize={inspectedProduct?.size ?? "S"}
          onClose={() => setInspectedProduct(null)}
          onAddToBag={handleAddToBag}
        />

        <AuthModal
          isOpen={isAuthOpen}
          user={authUser}
          isAdminVerified={canAccessAdmin}
          mfaPendingEmail={mfaPendingEmail}
          onClose={() => setIsAuthOpen(false)}
          onAuthenticated={handleAuthenticated}
          onSignOut={() => void handleSignOut()}
          onOpenAdmin={() => handleNavigateView("admin")}
        />
      </div>
    </MotionConfig>
  );
}
