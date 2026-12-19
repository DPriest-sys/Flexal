import {
  LATEST_PRODUCTS,
  ProductCategory,
  ProductItem,
  ProductSwatch,
} from "../data/products";
import { supabase } from "./supabase";

const VALID_CATEGORIES = new Set<Exclude<ProductCategory, "All">>([
  "Sets",
  "Tops",
  "Leggings",
  "Accessories",
]);

const BUNDLED_IMAGE_BY_ID = new Map(
  LATEST_PRODUCTS.map((product) => [product.id, product.image])
);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function sanitizeImageUrl(rawUrl: unknown, productId = ""): string {
  const fallback = productId ? BUNDLED_IMAGE_BY_ID.get(productId) ?? "" : "";
  if (typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }

  return fallback;
}

function sanitizeSwatches(raw: unknown): ProductSwatch[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const valid = raw
    .filter(
      (item): item is { name: string; bgClass: string } =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as { name?: unknown }).name === "string" &&
        typeof (item as { bgClass?: unknown }).bgClass === "string"
    )
    .map((item) => ({
      name: item.name.trim(),
      bgClass: item.bgClass.trim(),
    }))
    .filter((item) => item.name.length > 0 && /^bg-\[#[0-9a-fA-F]{6}\]$/.test(item.bgClass));

  return valid.length > 0 ? valid : undefined;
}

export interface AdminProductRecord extends ProductItem {
  isActive: boolean;
  sortOrder: number;
  imageUrlRaw: string;
}

function mapProductRow(row: Record<string, unknown>): AdminProductRecord | null {
  const id = typeof row.id === "string" ? row.id.trim() : "";
  const name = typeof row.name === "string" ? row.name.trim() : "";
  const categoryRaw = typeof row.category === "string" ? row.category.trim() : "";
  const colorway = typeof row.colorway === "string" ? row.colorway.trim() : "";
  const price = typeof row.price === "number" ? row.price : Number(row.price);
  const description = typeof row.description === "string" ? row.description.trim() : "";
  const fabric = typeof row.fabric === "string" ? row.fabric.trim() : "";
  const imageUrlRaw = typeof row.image_url === "string" ? row.image_url.trim() : "";
  const isActive = typeof row.is_active === "boolean" ? row.is_active : true;
  const sortOrder =
    typeof row.sort_order === "number" && Number.isFinite(row.sort_order)
      ? Math.round(row.sort_order)
      : 0;

  if (!id || !name || !VALID_CATEGORIES.has(categoryRaw as Exclude<ProductCategory, "All">)) {
    return null;
  }
  if (!Number.isFinite(price) || price < 0) {
    return null;
  }

  const rawSizes = Array.isArray(row.sizes) ? row.sizes : [];
  const sizes = rawSizes
    .filter((s): s is string => typeof s === "string")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (sizes.length === 0) {
    return null;
  }

  const compareAtRaw = row.compare_at_price;
  const compareAtPrice =
    typeof compareAtRaw === "number" && Number.isFinite(compareAtRaw) && compareAtRaw >= 0
      ? Math.round(compareAtRaw)
      : undefined;

  return {
    id,
    name,
    category: categoryRaw as Exclude<ProductCategory, "All">,
    colorway: colorway || "Signature",
    price: Math.round(price),
    compareAtPrice,
    promoLabel:
      typeof row.promo_label === "string" && row.promo_label.trim()
        ? row.promo_label.trim()
        : undefined,
    image: sanitizeImageUrl(imageUrlRaw, id),
    imageUrlRaw,
    sizes,
    tag: typeof row.tag === "string" && row.tag.trim() ? row.tag.trim() : undefined,
    swatches: sanitizeSwatches(row.swatches),
    description,
    fabric,
    isActive,
    sortOrder,
  };
}

export async function fetchStoreProducts(): Promise<ProductItem[]> {
  if (!supabase) return LATEST_PRODUCTS;

  try {
    const { data, error } = await supabase
      .from("products")
      .select(
        "id, name, category, colorway, price, compare_at_price, promo_label, image_url, sizes, tag, swatches, description, fabric, is_active, sort_order"
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error || !Array.isArray(data) || data.length === 0) {
      return LATEST_PRODUCTS;
    }

    const mapped = data
      .map((row) => mapProductRow(row as Record<string, unknown>))
      .filter((item): item is AdminProductRecord => item !== null);

    return mapped.length > 0 ? mapped : LATEST_PRODUCTS;
  } catch {
    return LATEST_PRODUCTS;
  }
}

export interface InquiryPayload {
  name: string;
  age?: string;
  message: string;
}

export async function submitInquiry(payload: InquiryPayload): Promise<boolean> {
  if (!supabase) return false;

  const name = payload.name.trim().slice(0, 120);
  const message = payload.message.trim().slice(0, 2000);
  if (!name || !message) return false;

  let parsedAge: number | null = null;
  if (payload.age && payload.age.trim()) {
    const candidate = Number.parseInt(payload.age.trim(), 10);
    if (Number.isInteger(candidate) && candidate >= 5 && candidate <= 60) {
      parsedAge = candidate;
    }
  }

  try {
    const { error } = await supabase.from("inquiries").insert({
      name,
      age: parsedAge,
      message,
      status: "new",
    });
    return !error;
  } catch {
    return false;
  }
}

export interface OrderLinePayload {
  product_id: string;
  name: string;
  colorway: string;
  size: string;
  quantity: number;
  unit_price: number;
}

export async function recordOrder(
  items: OrderLinePayload[],
  deliveryNote: string
): Promise<boolean> {
  if (!supabase) return false;

  const sanitizedItems = items
    .filter(
      (item) =>
        item.product_id.trim().length > 0 &&
        item.name.trim().length > 0 &&
        item.size.trim().length > 0 &&
        Number.isInteger(item.quantity) &&
        item.quantity > 0 &&
        Number.isFinite(item.unit_price) &&
        item.unit_price >= 0
    )
    .map((item) => ({
      product_id: item.product_id.trim().slice(0, 80),
      name: item.name.trim().slice(0, 140),
      colorway: item.colorway.trim().slice(0, 80),
      size: item.size.trim().slice(0, 32),
      quantity: item.quantity,
      unit_price: Math.round(item.unit_price),
    }));

  if (sanitizedItems.length === 0) return false;

  const subtotal = sanitizedItems.reduce(
    (sum, item) => sum + item.unit_price * item.quantity,
    0
  );
  const trimmedNote = deliveryNote.trim().slice(0, 500);

  try {
    const { error } = await supabase.from("orders").insert({
      items: sanitizedItems,
      subtotal,
      delivery_note: trimmedNote || null,
      channel: "whatsapp",
      status: "pending",
    });
    return !error;
  } catch {
    return false;
  }
}

export type InquiryStatus = "new" | "reviewed" | "closed";
export type OrderStatus = "pending" | "confirmed" | "completed" | "cancelled";

export interface AdminInquiryRecord {
  id: string;
  name: string;
  age: number | null;
  message: string;
  status: InquiryStatus;
  createdAt: string;
}

export interface AdminOrderRecord {
  id: string;
  items: OrderLinePayload[];
  subtotal: number;
  deliveryNote: string | null;
  status: OrderStatus;
  createdAt: string;
}

export interface AdminProductInput {
  id: string;
  name: string;
  category: Exclude<ProductCategory, "All">;
  colorway: string;
  price: number;
  imageUrl: string;
  sizes: string[];
  tag: string;
  description: string;
  fabric: string;
  isActive: boolean;
  sortOrder: number;
}

export async function fetchAdminProducts(): Promise<{
  data: AdminProductRecord[];
  error: string | null;
}> {
  if (!supabase) return { data: [], error: "Supabase is not configured." };

  const { data, error } = await supabase
    .from("products")
    .select(
      "id, name, category, colorway, price, compare_at_price, promo_label, image_url, sizes, tag, swatches, description, fabric, is_active, sort_order"
    )
    .order("sort_order", { ascending: true });

  if (error) {
    return { data: [], error: error.message };
  }

  const mapped = (data ?? [])
    .map((row) => mapProductRow(row as Record<string, unknown>))
    .filter((item): item is AdminProductRecord => item !== null);

  return { data: mapped, error: null };
}

export async function upsertAdminProduct(
  input: AdminProductInput
): Promise<{ error: string | null }> {
  if (!supabase) return { error: "Supabase is not configured." };

  const cleanId = input.id
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  if (!cleanId) return { error: "Please provide a valid product name or ID." };
  if (!input.name.trim()) return { error: "Product name is required." };
  if (!VALID_CATEGORIES.has(input.category)) return { error: "Invalid product category." };
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { error: "Price must be a non-negative number." };
  }

  const cleanSizes = input.sizes
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (cleanSizes.length === 0) {
    return { error: "Include at least one size (for example: XS, S, M, L)." };
  }

  const cleanImageUrl = sanitizeImageUrl(input.imageUrl, "");
  if (input.imageUrl.trim() && !cleanImageUrl) {
    return { error: "Image URL must start with https://, http://, or /." };
  }

  const { error } = await supabase.from("products").upsert(
    {
      id: cleanId,
      name: input.name.trim().slice(0, 140),
      category: input.category,
      colorway: input.colorway.trim().slice(0, 80) || "Signature",
      price: Math.round(input.price),
      image_url: cleanImageUrl,
      sizes: cleanSizes,
      tag: input.tag.trim().slice(0, 60) || null,
      description: input.description.trim().slice(0, 1000),
      fabric: input.fabric.trim().slice(0, 200),
      is_active: input.isActive,
      sort_order: Number.isFinite(input.sortOrder) ? Math.round(input.sortOrder) : 0,
    },
    { onConflict: "id" }
  );

  return { error: error ? error.message : null };
}

export async function deleteAdminProduct(
  productId: string
): Promise<{ error: string | null }> {
  if (!supabase) return { error: "Supabase is not configured." };
  const cleanId = productId.trim();
  if (!cleanId) return { error: "Invalid product ID." };

  const { error } = await supabase.from("products").delete().eq("id", cleanId);
  return { error: error ? error.message : null };
}

export async function fetchAdminInquiries(): Promise<{
  data: AdminInquiryRecord[];
  error: string | null;
}> {
  if (!supabase) return { data: [], error: "Supabase is not configured." };

  const { data, error } = await supabase
    .from("inquiries")
    .select("id, name, age, message, status, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return { data: [], error: error.message };
  }

  const mapped: AdminInquiryRecord[] = (data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
    age: typeof row.age === "number" ? row.age : null,
    message: String(row.message ?? ""),
    status: (["new", "reviewed", "closed"].includes(String(row.status))
      ? row.status
      : "new") as InquiryStatus,
    createdAt: String(row.created_at ?? ""),
  }));

  return { data: mapped, error: null };
}

export async function updateInquiryStatus(
  id: string,
  status: InquiryStatus
): Promise<{ error: string | null }> {
  if (!supabase) return { error: "Supabase is not configured." };
  const { error } = await supabase
    .from("inquiries")
    .update({ status })
    .eq("id", id);
  return { error: error ? error.message : null };
}

export async function fetchAdminOrders(): Promise<{
  data: AdminOrderRecord[];
  error: string | null;
}> {
  if (!supabase) return { data: [], error: "Supabase is not configured." };

  const { data, error } = await supabase
    .from("orders")
    .select("id, items, subtotal, delivery_note, status, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return { data: [], error: error.message };
  }

  const mapped: AdminOrderRecord[] = (data ?? []).map((row) => ({
    id: String(row.id),
    items: Array.isArray(row.items) ? (row.items as OrderLinePayload[]) : [],
    subtotal: typeof row.subtotal === "number" ? row.subtotal : Number(row.subtotal ?? 0),
    deliveryNote: typeof row.delivery_note === "string" ? row.delivery_note : null,
    status: (["pending", "confirmed", "completed", "cancelled"].includes(String(row.status))
      ? row.status
      : "pending") as OrderStatus,
    createdAt: String(row.created_at ?? ""),
  }));

  return { data: mapped, error: null };
}

export async function updateOrderStatus(
  id: string,
  status: OrderStatus
): Promise<{ error: string | null }> {
  if (!supabase) return { error: "Supabase is not configured." };
  const { error } = await supabase
    .from("orders")
    .update({ status })
    .eq("id", id);
  return { error: error ? error.message : null };
}

export async function uploadProductImage(
  file: File
): Promise<{ url: string | null; error: string | null }> {
  if (!supabase) return { url: null, error: "Supabase is not configured." };
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return { url: null, error: "Please upload a JPG, PNG, or WebP image." };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { url: null, error: "Image must be 5 MB or smaller." };
  }

  const ext =
    file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const filename = `product-${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;

  const { error } = await supabase.storage
    .from("product-images")
    .upload(filename, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) {
    return {
      url: null,
      error: `${error.message} (make sure supabase/admin_setup.sql has been run).`,
    };
  }

  const { data } = supabase.storage.from("product-images").getPublicUrl(filename);
  const safeUrl = sanitizeImageUrl(data?.publicUrl);
  if (!safeUrl) {
    return { url: null, error: "Unable to resolve uploaded image URL." };
  }
  return { url: safeUrl, error: null };
}
