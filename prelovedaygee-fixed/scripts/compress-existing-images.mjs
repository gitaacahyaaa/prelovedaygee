// Compress photos that are ALREADY in Supabase Storage.
//
//   npm i -D sharp
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=xxxx node scripts/compress-existing-images.mjs          (dry run)
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/compress-existing-images.mjs --apply                          (do it)
//
// The service-role key is secret: use it only in your terminal. Never put it in
// .env.local with a VITE_ prefix, never add it to Vercel, never commit it.

import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import { randomUUID } from 'node:crypto';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.');
  process.exit(1);
}
const APPLY = process.argv.includes('--apply');
const SKIP_UNDER = 300 * 1024; // leave files already under 300 KB alone
const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const PRODUCT_MARKER = '/storage/v1/object/public/product-images/';
const SITE_MARKER = '/storage/v1/object/public/site-assets/';

async function shrink(url, maxSize) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download ${res.status}`);
  const input = Buffer.from(await res.arrayBuffer());
  if (input.length < SKIP_UNDER) return null;
  const output = await sharp(input).rotate().resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
  if (output.length >= input.length) return null;
  return { output, before: input.length, after: output.length };
}

const kb = (n) => `${Math.round(n / 1024)} KB`;
let saved = 0;

// 1) Product photos
const { data: images, error: imgErr } = await sb.from('product_images').select('id, product_id, image_url');
if (imgErr) throw imgErr;
for (const img of images) {
  if (!img.image_url.includes(PRODUCT_MARKER)) continue;
  try {
    const r = await shrink(img.image_url, 1400);
    if (!r) { console.log(`skip   ${img.image_url.split('/').pop()}`); continue; }
    console.log(`${APPLY ? 'shrink' : 'would '} ${img.image_url.split('/').pop()}  ${kb(r.before)} -> ${kb(r.after)}`);
    saved += r.before - r.after;
    if (!APPLY) continue;
    const newPath = `${img.product_id}/${randomUUID()}.webp`;
    const up = await sb.storage.from('product-images').upload(newPath, r.output, { contentType: 'image/webp', cacheControl: '31536000' });
    if (up.error) throw up.error;
    const newUrl = sb.storage.from('product-images').getPublicUrl(newPath).data.publicUrl;
    const upd = await sb.from('product_images').update({ image_url: newUrl }).eq('id', img.id);
    if (upd.error) throw upd.error;
    await sb.storage.from('product-images').remove([decodeURIComponent(img.image_url.split(PRODUCT_MARKER)[1])]);
  } catch (e) { console.error(`FAILED ${img.image_url}: ${e.message}`); }
}

// 2) Homepage photos (only the ones uploaded to your own storage)
const { data: settings, error: setErr } = await sb.from('site_settings').select('key, value').in('key', ['hero_image_main', 'hero_image_small', 'story_image']);
if (setErr) throw setErr;
for (const row of settings) {
  const url = String(row.value ?? '');
  if (!url.includes(SITE_MARKER)) continue;
  try {
    const r = await shrink(url, 1800);
    if (!r) { console.log(`skip   ${row.key}`); continue; }
    console.log(`${APPLY ? 'shrink' : 'would '} ${row.key}  ${kb(r.before)} -> ${kb(r.after)}`);
    saved += r.before - r.after;
    if (!APPLY) continue;
    const newPath = `homepage/${row.key}/${randomUUID()}.webp`;
    const up = await sb.storage.from('site-assets').upload(newPath, r.output, { contentType: 'image/webp', cacheControl: '31536000' });
    if (up.error) throw up.error;
    const newUrl = sb.storage.from('site-assets').getPublicUrl(newPath).data.publicUrl;
    const upd = await sb.from('site_settings').update({ value: newUrl }).eq('key', row.key);
    if (upd.error) throw upd.error;
    await sb.storage.from('site-assets').remove([decodeURIComponent(url.split(SITE_MARKER)[1])]);
  } catch (e) { console.error(`FAILED ${row.key}: ${e.message}`); }
}

console.log(`\n${APPLY ? 'Saved' : 'Would save'} about ${kb(saved)}.${APPLY ? '' : '  Run again with --apply to do it.'}`);
