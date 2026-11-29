-- PRELOVEDAY GEE catalog foundation
-- Apply in Supabase SQL Editor or with `supabase db push`.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Security-definer helper avoids querying admin_users directly from its own RLS policies.
create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users au
    where au.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_not_own_parent check (parent_id is null or parent_id <> id)
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text,
  size text,
  price numeric(12,2) not null check (price >= 0),
  condition text not null check (condition in ('like_new', 'very_good', 'good')),
  availability text not null default 'available' check (availability in ('available', 'sold')),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  alt_text text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Public brand content (e.g. shop name, hero copy, WhatsApp number, Instagram URL).
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  is_public boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Optional account-based wishlist. A guest storefront can instead keep wishlist IDs in local storage.
create table if not exists public.wishlist_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists categories_set_updated_at on public.categories;
create trigger categories_set_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();
drop trigger if exists site_settings_set_updated_at on public.site_settings;
create trigger site_settings_set_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

-- Public-safe catalog projection. Sold products keep the fields needed for their card,
-- while details and ordered images are returned only for available products.
create or replace view public.catalog_products
with (security_barrier = true)
as
select
  p.id,
  p.category_id,
  c.name as category_name,
  p.name,
  p.slug,
  case when p.availability = 'available' then p.description else null end as description,
  case when p.availability = 'available' then p.size else null end as size,
  p.price,
  p.condition,
  p.availability,
  coalesce(
    jsonb_agg(jsonb_build_object(
      'id', i.id,
      'image_url', i.image_url,
      'alt_text', i.alt_text,
      'sort_order', i.sort_order
    ) order by i.sort_order) filter (where i.id is not null),
    '[]'::jsonb
  ) as product_images
from public.products p
left join public.categories c on c.id = p.category_id and c.is_active
left join public.product_images i on i.product_id = p.id
where p.is_published
  and (p.availability = 'available' or i.sort_order = 0 or i.id is null)
group by p.id, c.name;

create index if not exists categories_parent_sort_idx on public.categories(parent_id, sort_order);
create index if not exists products_catalog_idx on public.products(is_published, category_id, availability);
create index if not exists product_images_product_sort_idx on public.product_images(product_id, sort_order);

alter table public.admin_users enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.site_settings enable row level security;
alter table public.wishlist_items enable row level security;

-- Admin membership is provisioned by the project owner in Supabase; users cannot self-enroll.
create policy "admins can read admin list" on public.admin_users
  for select to authenticated using (public.is_store_admin());

create policy "public reads active categories" on public.categories
  for select to anon, authenticated using (is_active or public.is_store_admin());
create policy "admins manage categories" on public.categories
  for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

-- Sold listings stay visible in the catalog so the UI can show a SOLD sticker.
create policy "admins read products" on public.products
  for select to authenticated using (public.is_store_admin());
create policy "admins manage products" on public.products
  for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

create policy "admins read product images" on public.product_images
  for select to authenticated using (public.is_store_admin());
create policy "admins manage product images" on public.product_images
  for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

create policy "public reads public settings" on public.site_settings
  for select to anon, authenticated using (is_public or public.is_store_admin());
create policy "admins manage site settings" on public.site_settings
  for all to authenticated using (public.is_store_admin()) with check (public.is_store_admin());

create policy "users read own wishlist" on public.wishlist_items
  for select to authenticated using (user_id = (select auth.uid()) or public.is_store_admin());
create policy "users add to own wishlist" on public.wishlist_items
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "users remove from own wishlist" on public.wishlist_items
  for delete to authenticated using (user_id = (select auth.uid()) or public.is_store_admin());

grant select on public.categories, public.site_settings to anon, authenticated;
grant select on public.catalog_products to anon, authenticated;
grant select on public.products, public.product_images to authenticated;
grant select, insert, update, delete on public.categories, public.products, public.product_images, public.site_settings to authenticated;
grant select on public.admin_users to authenticated;
grant select, insert, delete on public.wishlist_items to authenticated;

