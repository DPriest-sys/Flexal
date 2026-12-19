-- Flexal Storefront Schema for Supabase (PostgreSQL)
-- Run this script once in your Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. Products catalog
create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null check (category in ('Sets', 'Tops', 'Leggings', 'Accessories')),
  colorway text not null,
  price integer not null check (price >= 0),
  compare_at_price integer check (compare_at_price is null or compare_at_price >= 0),
  promo_label text,
  image_url text not null default '',
  sizes text[] not null default '{}',
  tag text,
  swatches jsonb not null default '[]'::jsonb,
  description text not null default '',
  fabric text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "Public can read active products" on public.products;
create policy "Public can read active products"
  on public.products
  for select
  to anon, authenticated
  using (is_active = true);

-- 2. Contact / class booking inquiries
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  age integer check (age is null or (age >= 5 and age <= 60)),
  message text not null check (char_length(trim(message)) between 1 and 2000),
  status text not null default 'new' check (status in ('new', 'reviewed', 'closed')),
  created_at timestamptz not null default now()
);

alter table public.inquiries enable row level security;

drop policy if exists "Public can submit inquiries" on public.inquiries;
create policy "Public can submit inquiries"
  on public.inquiries
  for insert
  to anon, authenticated
  with check (
    status = 'new'
    and char_length(trim(name)) between 1 and 120
    and (age is null or (age >= 5 and age <= 60))
    and char_length(trim(message)) between 1 and 2000
  );

-- 3. WhatsApp checkout order records
-- Note: Prices sent from the browser are estimates; confirm final pricing before fulfillment.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0),
  subtotal integer not null check (subtotal >= 0),
  delivery_note text check (delivery_note is null or char_length(delivery_note) <= 500),
  channel text not null default 'whatsapp' check (channel = 'whatsapp'),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;

drop policy if exists "Public can submit pending orders" on public.orders;
create policy "Public can submit pending orders"
  on public.orders
  for insert
  to anon, authenticated
  with check (
    channel = 'whatsapp'
    and status = 'pending'
    and subtotal >= 0
    and jsonb_typeof(items) = 'array'
    and jsonb_array_length(items) > 0
    and (delivery_note is null or char_length(delivery_note) <= 500)
  );

-- Seed initial Flexal products (leave image_url empty to reuse bundled WebP assets, or paste hosted URLs)
insert into public.products (
  id, name, category, colorway, price, image_url, sizes, tag, swatches, description, fabric, sort_order
) values
  (
    'fx-sculpt-set',
    'Sculpt Ribbed Two-Piece Set',
    'Sets',
    'Deep Espresso',
    78000,
    '',
    array['XS', 'S', 'M', 'L'],
    'New Arrival',
    '[{"name":"Deep Espresso","bgClass":"bg-[#4A2D1D]"},{"name":"Soft Blush","bgClass":"bg-[#F7BACA]"},{"name":"Warm Ivory","bgClass":"bg-[#EAE4D9]"}]'::jsonb,
    'Seamless high-waisted compression legging paired with a supportive scoop-neck ribbed bra. Built for unrestricted reformer pilates and studio training.',
    '78% Recycled Polyamide · 22% Elastane',
    1
  ),
  (
    'fx-ballet-wrap',
    'Ballet Modal Wrap Top',
    'Tops',
    'Soft Blush',
    45000,
    '',
    array['XS', 'S', 'M', 'L'],
    'Studio Favorite',
    '[{"name":"Soft Blush","bgClass":"bg-[#F7BACA]"},{"name":"Deep Espresso","bgClass":"bg-[#4A2D1D]"},{"name":"Warm Ivory","bgClass":"bg-[#EAE4D9]"}]'::jsonb,
    'Lightweight long-sleeve wrap silhouette with elongated waist ties and soft ribbed cuffs for warm-ups and effortless post-studio layering.',
    '92% Tencel Modal · 8% Spandex',
    2
  ),
  (
    'fx-tailored-legging',
    'Tailored Seam Compression Legging',
    'Leggings',
    'Warm Ivory',
    58000,
    '',
    array['XS', 'S', 'M', 'L'],
    null,
    '[{"name":"Warm Ivory","bgClass":"bg-[#EAE4D9]"},{"name":"Deep Espresso","bgClass":"bg-[#4A2D1D]"},{"name":"Noir","bgClass":"bg-[#1A1716]"}]'::jsonb,
    'Double-lined matte compression legging engineered with contoured side seams and a smooth roll-resistant waistband.',
    '75% Nylon · 25% Lycra Sport',
    3
  ),
  (
    'fx-atelier-unitard',
    'Atelier Sculpt Unitard',
    'Sets',
    'Deep Espresso',
    85000,
    '',
    array['XS', 'S', 'M', 'L'],
    'Limited Run',
    '[{"name":"Deep Espresso","bgClass":"bg-[#4A2D1D]"},{"name":"Noir","bgClass":"bg-[#1A1716]"},{"name":"Rose Pink","bgClass":"bg-[#E05586]"}]'::jsonb,
    'One-piece full-length bodysuit featuring sculpted princess seams, an open racerback, and four-way brushed matte stretch.',
    '76% Polyamide · 24% Elastane',
    4
  ),
  (
    'fx-rose-tank',
    'Contour High-Neck Rib Tank',
    'Tops',
    'Rose Pink',
    36000,
    '',
    array['XS', 'S', 'M', 'L'],
    null,
    '[{"name":"Rose Pink","bgClass":"bg-[#E05586]"},{"name":"Soft Blush","bgClass":"bg-[#F7BACA]"},{"name":"Warm Ivory","bgClass":"bg-[#EAE4D9]"}]'::jsonb,
    'Form-fitting high-neck tank crafted in breathable micro-ribbed jersey with a clean cutaway shoulder profile.',
    '88% Combed Organic Cotton · 12% Elastane',
    5
  ),
  (
    'fx-canvas-tote',
    'Studio Canvas Mat Tote',
    'Accessories',
    'Ivory & Espresso',
    52000,
    '',
    array['One Size'],
    null,
    '[{"name":"Ivory & Espresso","bgClass":"bg-[#EAE4D9]"},{"name":"Deep Espresso","bgClass":"bg-[#4A2D1D]"}]'::jsonb,
    'Heavyweight unbleached organic cotton canvas tote finished with vegetable-tanned espresso leather straps and an integrated mat sleeve.',
    '100% Organic 18oz Cotton Canvas · Full-Grain Trim',
    6
  )
on conflict (id) do nothing;
