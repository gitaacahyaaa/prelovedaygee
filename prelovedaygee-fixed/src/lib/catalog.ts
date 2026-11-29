import { supabase } from './supabase';

export type Availability = 'available' | 'sold';
export type ProductCondition = 'like_new' | 'very_good' | 'good';

export type CatalogProduct = {
  id: string;
  category_id: string | null;
  category_name: string | null;
  name: string;
  slug: string;
  description: string | null;
  size: string | null;
  price: number;
  condition: ProductCondition;
  availability: Availability;
  sort_order: number;
  product_images: { id: string; image_url: string; alt_text: string | null; sort_order: number }[];
  created_at?: string;
};

const productFields = 'id, category_id, category_name, name, slug, description, size, price, condition, availability, product_images, sort_order';

export async function getCatalog() {
  return supabase
    .from('catalog_products')
    .select(productFields)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
}

// Call this from product-detail routes. Sold products remain in the grid but have no detail page.
export async function getAvailableProduct(slug: string) {
  return supabase
    .from('catalog_products')
    .select(productFields)
    .eq('slug', slug)
    .eq('availability', 'available')
    .maybeSingle();
}

export async function getPublicSettings() {
  const { data, error } = await supabase.from('site_settings').select('key,value').eq('is_public', true);
  const settings: Record<string, string> = {};
  for (const row of data ?? []) settings[row.key] = String(row.value ?? '');
  return { data: settings, error };
}

export function getWhatsAppOrderUrl(phone: string, product: Pick<CatalogProduct, 'name' | 'slug' | 'availability'>) {
  if (product.availability !== 'available') return null;
  const message = `Hi, I'm interested in ${product.name} (${product.slug}).`;
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}
