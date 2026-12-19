import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { ProductCategory } from "../data/products";
import { formatPrice } from "../config/store";
import {
  AdminInquiryRecord,
  AdminOrderRecord,
  AdminProductInput,
  AdminProductRecord,
  InquiryStatus,
  OrderStatus,
  deleteAdminProduct,
  fetchAdminInquiries,
  fetchAdminOrders,
  fetchAdminProducts,
  updateInquiryStatus,
  updateOrderStatus,
  uploadProductImage,
  upsertAdminProduct,
} from "../lib/storefrontApi";

interface AdminPageProps {
  adminEmail: string;
  onBackToStore: () => void;
  onSignOut: () => void;
  onProductsUpdated: () => void;
}

type AdminTab = "products" | "inquiries" | "orders";

const EDITABLE_CATEGORIES: Exclude<ProductCategory, "All">[] = [
  "Sets",
  "Tops",
  "Leggings",
  "Accessories",
];

function createEmptyForm(sortOrder: number): AdminProductInput {
  return {
    id: "",
    name: "",
    category: "Sets",
    colorway: "",
    price: 0,
    imageUrl: "",
    sizes: ["XS", "S", "M", "L"],
    tag: "",
    description: "",
    fabric: "",
    isActive: true,
    sortOrder,
  };
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AdminPage({
  adminEmail,
  onBackToStore,
  onSignOut,
  onProductsUpdated,
}: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>("products");
  const [products, setProducts] = useState<AdminProductRecord[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiryRecord[]>([]);
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditingExisting, setIsEditingExisting] = useState(false);
  const [form, setForm] = useState<AdminProductInput>(() => createEmptyForm(1));
  const [sizesText, setSizesText] = useState("XS, S, M, L");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [prodRes, inqRes, ordRes] = await Promise.all([
      fetchAdminProducts(),
      fetchAdminInquiries(),
      fetchAdminOrders(),
    ]);

    setProducts(prodRes.data);
    setInquiries(inqRes.data);
    setOrders(ordRes.data);

    const firstError = prodRes.error || inqRes.error || ordRes.error;
    if (firstError) {
      setError(firstError);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function openNewProduct() {
    const nextOrder =
      products.length > 0 ? Math.max(...products.map((p) => p.sortOrder)) + 1 : 1;
    setForm(createEmptyForm(nextOrder));
    setSizesText("XS, S, M, L");
    setIsEditingExisting(false);
    setIsFormOpen(true);
    setError(null);
    setNotice(null);
  }

  function openEditProduct(product: AdminProductRecord) {
    setForm({
      id: product.id,
      name: product.name,
      category: product.category,
      colorway: product.colorway,
      price: product.price,
      imageUrl: product.imageUrlRaw,
      sizes: product.sizes,
      tag: product.tag ?? "",
      description: product.description,
      fabric: product.fabric,
      isActive: product.isActive,
      sortOrder: product.sortOrder,
    });
    setSizesText(product.sizes.join(", "));
    setIsEditingExisting(true);
    setIsFormOpen(true);
    setError(null);
    setNotice(null);
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    const derivedId =
      form.id.trim() ||
      `fx-${form.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40)}`;

    const parsedSizes = sizesText
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    const { error: saveErr } = await upsertAdminProduct({
      ...form,
      id: derivedId,
      sizes: parsedSizes,
    });

    setSaving(false);

    if (saveErr) {
      setError(saveErr);
      return;
    }

    setIsFormOpen(false);
    setNotice(isEditingExisting ? "Product updated." : "Product added.");
    await loadAll();
    onProductsUpdated();
  }

  async function handleDeleteProduct(product: AdminProductRecord) {
    setError(null);
    setNotice(null);
    const { error: delErr } = await deleteAdminProduct(product.id);
    if (delErr) {
      setError(delErr);
      return;
    }
    setNotice(`Removed "${product.name}".`);
    await loadAll();
    onProductsUpdated();
  }

  async function handleImageUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    const { url, error: uploadErr } = await uploadProductImage(file);
    setUploading(false);
    if (uploadErr || !url) {
      setError(uploadErr ?? "Image upload failed.");
      return;
    }
    setForm((prev) => ({ ...prev, imageUrl: url }));
    setNotice("Image uploaded.");
  }

  async function handleInquiryStatusChange(id: string, status: InquiryStatus) {
    setError(null);
    const { error: updErr } = await updateInquiryStatus(id, status);
    if (updErr) {
      setError(updErr);
      return;
    }
    setInquiries((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
  }

  async function handleOrderStatusChange(id: string, status: OrderStatus) {
    setError(null);
    const { error: updErr } = await updateOrderStatus(id, status);
    if (updErr) {
      setError(updErr);
      return;
    }
    setOrders((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
  }

  const activeProductsCount = products.filter((p) => p.isActive).length;
  const newInquiriesCount = inquiries.filter((i) => i.status === "new").length;
  const pendingOrdersCount = orders.filter((o) => o.status === "pending").length;

  return (
    <section className="py-12 md:py-16 bg-[#F8F6EE] min-h-[calc(100vh-4rem)]">
      <div className="max-w-[1200px] mx-auto px-6 space-y-8">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#4A2D1D]/12">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4A2D1D]/70 hover:text-[#4A2D1D] transition-colors cursor-pointer mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back to Storefront</span>
            </button>
            <h1 className="font-display text-3xl md:text-4xl text-[#4A2D1D]">
              Admin Dashboard
            </h1>
            <p className="text-xs text-[#4A2D1D]/65">Signed in as {adminEmail}</p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void loadAll()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#4A2D1D] bg-[#FEFEFE] border border-[#4A2D1D]/15 rounded-lg hover:bg-[#FED5E6]/40 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#FEFEFE] bg-[#4A2D1D] hover:bg-[#382115] rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-xl p-5">
            <p className="text-xs text-[#4A2D1D]/60">Total Products</p>
            <p className="font-display text-3xl text-[#4A2D1D] mt-1 tabular-nums">
              {products.length}
            </p>
          </div>
          <div className="bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-xl p-5">
            <p className="text-xs text-[#4A2D1D]/60">Active Listings</p>
            <p className="font-display text-3xl text-[#4A2D1D] mt-1 tabular-nums">
              {activeProductsCount}
            </p>
          </div>
          <div className="bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-xl p-5">
            <p className="text-xs text-[#4A2D1D]/60">New Inquiries</p>
            <p className="font-display text-3xl text-[#4A2D1D] mt-1 tabular-nums">
              {newInquiriesCount}
            </p>
          </div>
          <div className="bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-xl p-5">
            <p className="text-xs text-[#4A2D1D]/60">Pending Orders</p>
            <p className="font-display text-3xl text-[#4A2D1D] mt-1 tabular-nums">
              {pendingOrdersCount}
            </p>
          </div>
        </div>

        {/* Feedback Banners */}
        {error && (
          <div
            role="alert"
            className="text-xs leading-relaxed text-[#7A1E1E] bg-[#FCEAEA] border border-[#E5B8B8] rounded-xl px-4 py-3 flex items-start justify-between gap-4"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {notice && (
          <div className="text-xs leading-relaxed text-[#4A2D1D] bg-[#FED5E6]/60 border border-[#F7BACA] rounded-xl px-4 py-3 flex items-center justify-between gap-4">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notice"
              className="shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#4A2D1D]/12">
          <div className="flex items-center gap-6" role="tablist" aria-label="Admin sections">
            {(
              [
                { key: "products", label: `Products (${products.length})` },
                { key: "inquiries", label: `Inquiries (${inquiries.length})` },
                { key: "orders", label: `Orders (${orders.length})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`pb-3 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === tab.key
                    ? "border-[#4A2D1D] text-[#4A2D1D]"
                    : "border-transparent text-[#4A2D1D]/60 hover:text-[#4A2D1D]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "products" && (
            <button
              type="button"
              onClick={openNewProduct}
              className="mb-2 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FEFEFE] bg-[#4A2D1D] hover:bg-[#382115] rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Product</span>
            </button>
          )}
        </div>

        {/* Tab Panels */}
        {loading ? (
          <p className="py-12 text-center text-sm text-[#4A2D1D]/65">Loading records...</p>
        ) : activeTab === "products" ? (
          <div className="space-y-6">
            {isFormOpen && (
              <form
                onSubmit={handleSaveProduct}
                className="bg-[#FEFEFE] border border-[#4A2D1D]/15 rounded-2xl p-6 space-y-5"
              >
                <div className="flex items-center justify-between gap-4 border-b border-[#4A2D1D]/10 pb-3">
                  <h2 className="font-display text-2xl text-[#4A2D1D]">
                    {isEditingExisting ? "Edit Product" : "Add New Product"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setIsFormOpen(false)}
                    aria-label="Close product form"
                    className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[#4A2D1D]/15 text-[#4A2D1D] hover:bg-[#F8F6EE] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Product Name
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                      placeholder="Sculpt Ribbed Set"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Category
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          category: e.target.value as Exclude<ProductCategory, "All">,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D]"
                    >
                      {EDITABLE_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Price (₦)
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={form.price}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          price: Number.parseInt(e.target.value || "0", 10),
                        }))
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D] tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Colorway
                    </label>
                    <input
                      type="text"
                      value={form.colorway}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, colorway: e.target.value }))
                      }
                      placeholder="Deep Espresso"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Sizes (comma-separated)
                    </label>
                    <input
                      type="text"
                      required
                      value={sizesText}
                      onChange={(e) => setSizesText(e.target.value)}
                      placeholder="XS, S, M, L"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Sort Order
                    </label>
                    <input
                      type="number"
                      value={form.sortOrder}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          sortOrder: Number.parseInt(e.target.value || "0", 10),
                        }))
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D] tabular-nums"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Image URL (leave blank for default image on existing items)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="text"
                        value={form.imageUrl}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, imageUrl: e.target.value }))
                        }
                        placeholder="https://... or upload an image"
                        className="flex-1 px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D]"
                      />
                      <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#4A2D1D] bg-[#FED5E6] hover:bg-[#F7BACA] border border-[#F7BACA] rounded-lg transition-colors cursor-pointer shrink-0">
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{uploading ? "Uploading..." : "Upload Image"}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploading}
                          onChange={(e) => void handleImageUpload(e.target.files?.[0])}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Fabric Details
                    </label>
                    <input
                      type="text"
                      value={form.fabric}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, fabric: e.target.value }))
                      }
                      placeholder="78% Recycled Polyamide · 22% Elastane"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Tag (optional)
                    </label>
                    <input
                      type="text"
                      value={form.tag}
                      onChange={(e) => setForm((prev) => ({ ...prev, tag: e.target.value }))}
                      placeholder="New Arrival"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D]"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold text-[#4A2D1D] mb-1.5">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, description: e.target.value }))
                      }
                      placeholder="Describe fit, support, and intended studio movement."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D] resize-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#4A2D1D]/10">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#4A2D1D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                      }
                      className="accent-[#4A2D1D] w-4 h-4"
                    />
                    <span>Visible on storefront</span>
                  </label>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsFormOpen(false)}
                      className="px-4 py-2.5 text-xs font-semibold text-[#4A2D1D] bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg hover:bg-[#FED5E6]/40 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving || uploading}
                      className="px-5 py-2.5 text-xs font-semibold text-[#FEFEFE] bg-[#4A2D1D] hover:bg-[#382115] rounded-lg disabled:opacity-60 cursor-pointer"
                    >
                      {saving
                        ? "Saving..."
                        : isEditingExisting
                        ? "Save Changes"
                        : "Create Product"}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {products.length === 0 ? (
              <p className="py-12 text-center text-sm text-[#4A2D1D]/65 bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-xl">
                No products found yet.
              </p>
            ) : (
              <div className="bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-2xl overflow-hidden divide-y divide-[#4A2D1D]/10">
                {products.map((product) => (
                  <div
                    key={product.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4"
                  >
                    <div className="w-16 h-20 rounded-lg bg-[#F8F6EE] overflow-hidden shrink-0">
                      {product.image && (
                        <img
                          src={product.image}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#4A2D1D] truncate">
                          {product.name}
                        </h3>
                        {!product.isActive && (
                          <span className="text-[11px] font-medium text-[#4A2D1D]/60">
                            Hidden
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4A2D1D]/65">
                        {product.category} · {product.colorway} · Sizes{" "}
                        {product.sizes.join(", ")}
                      </p>
                      <p className="text-sm font-semibold text-[#4A2D1D] tabular-nums">
                        {formatPrice(product.price)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditProduct(product)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#4A2D1D] bg-[#F8F6EE] hover:bg-[#FED5E6]/60 border border-[#4A2D1D]/15 rounded-lg transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(product)}
                        aria-label={`Delete ${product.name}`}
                        className="inline-flex items-center justify-center w-9 h-9 text-[#7A1E1E] bg-[#FCEAEA]/70 hover:bg-[#FCEAEA] border border-[#E5B8B8] rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : activeTab === "inquiries" ? (
          inquiries.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#4A2D1D]/65 bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-xl">
              No inquiries received yet.
            </p>
          ) : (
            <div className="space-y-3">
              {inquiries.map((inquiry) => (
                <article
                  key={inquiry.id}
                  className="bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#4A2D1D]">
                        {inquiry.name}
                        {inquiry.age !== null ? ` · Age ${inquiry.age}` : ""}
                      </h3>
                      <p className="text-xs text-[#4A2D1D]/55 mt-0.5">
                        {formatDate(inquiry.createdAt)}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for inquiry from ${inquiry.name}`}
                      value={inquiry.status}
                      onChange={(e) =>
                        void handleInquiryStatusChange(
                          inquiry.id,
                          e.target.value as InquiryStatus
                        )
                      }
                      className="px-3 py-1.5 text-xs font-semibold bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D]"
                    >
                      <option value="new">New</option>
                      <option value="reviewed">Reviewed</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                  <p className="text-sm leading-relaxed text-[#4A2D1D]/80 whitespace-pre-wrap">
                    {inquiry.message}
                  </p>
                </article>
              ))}
            </div>
          )
        ) : orders.length === 0 ? (
          <p className="py-12 text-center text-sm text-[#4A2D1D]/65 bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-xl">
            No WhatsApp orders recorded yet.
          </p>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <article
                key={order.id}
                className="bg-[#FEFEFE] border border-[#4A2D1D]/12 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-[#4A2D1D] tabular-nums">
                      Order · {formatPrice(order.subtotal)}
                    </h3>
                    <p className="text-xs text-[#4A2D1D]/55 mt-0.5">
                      {formatDate(order.createdAt)}
                    </p>
                  </div>
                  <select
                    aria-label="Order status"
                    value={order.status}
                    onChange={(e) =>
                      void handleOrderStatusChange(
                        order.id,
                        e.target.value as OrderStatus
                      )
                    }
                    className="px-3 py-1.5 text-xs font-semibold bg-[#F8F6EE] border border-[#4A2D1D]/15 rounded-lg text-[#4A2D1D] focus:outline-none focus:border-[#4A2D1D]"
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <ul className="divide-y divide-[#4A2D1D]/8 text-xs text-[#4A2D1D]/80">
                  {order.items.map((item, idx) => (
                    <li
                      key={`${order.id}-${idx}`}
                      className="py-1.5 flex items-center justify-between gap-3"
                    >
                      <span>
                        {item.name} ({item.colorway}, {item.size}) × {item.quantity}
                      </span>
                      <span className="font-semibold text-[#4A2D1D] tabular-nums">
                        {formatPrice(item.unit_price * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                {order.deliveryNote && (
                  <p className="text-xs text-[#4A2D1D]/70 pt-1 border-t border-[#4A2D1D]/8">
                    Note: {order.deliveryNote}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
