-- Control the display order of products inside each category shelf.
alter table public.products
  add column if not exists sort_order integer not null default 1;

with ranked_products as (
  select id, row_number() over (partition by category_id order by created_at asc, id) as position
  from public.products
)
update public.products p
set sort_order = ranked_products.position
from ranked_products
where ranked_products.id = p.id;

-- Expose the new order value through the existing public-safe catalog view.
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
  ) as product_images,
  p.sort_order
from public.products p
left join public.categories c on c.id = p.category_id and c.is_active
left join public.product_images i on i.product_id = p.id
where p.is_published
  and (p.availability = 'available' or i.sort_order = 0 or i.id is null)
group by p.id, c.name;
