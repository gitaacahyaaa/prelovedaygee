export const DEFAULT_STORE_CONTENT = {
  brand_name: 'preloveday gee',
  nav_shop: 'SHOP ALL',
  nav_story: 'OUR STORY',
  nav_contact: 'CONTACT',
  nav_shop_cta: 'SHOP',
  announcement: 'SECOND LIFE, FIRST-CLASS STYLE ✳ DROP BARU SETIAP MINGGU',
  hero_eyebrow: 'PRELOVED, RE-LOVED',
  hero_line_one: 'Good clothes.',
  hero_line_two_highlight: 'Great',
  hero_line_two_rest: 'second',
  hero_line_three: 'chapters.',
  hero_description: 'Temuan preloved pilihan buat gaya kamu. Unik, terjangkau, dan siap jadi cerita baru.',
  hero_button: 'EXPLORE THE DROP',
  hero_note: 'SATUAN, JADI NGGAK ADA YANG SAMA',
  hero_image_main: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1100&q=85',
  hero_image_small: 'https://images.unsplash.com/photo-1551488831-00ddcb6c6bd3?auto=format&fit=crop&w=500&q=85',
  hero_sticker: 'WEAR\nIT\nAGAIN',
  hero_caption: 'CURATED FINDS\nFOR YOUR EVERYDAY',
  scroll_label: 'SCROLL TO EXPLORE',
  ticker_text: 'FIND YOUR NEXT FAV ✳ PRELOVED WITH PURPOSE ✳ STYLE HAS NO REPEAT ✳',
  catalog_eyebrow: 'THE GOOD FINDS',
  catalog_title_first: 'Freshly',
  catalog_title_highlight: 'found.',
  catalog_description: 'Setiap item dipilih satu per satu.\nKalau cocok, jangan kelamaan ya!',
  catalog_all_label: 'ALL FINDS',
  catalog_search_placeholder: 'Cari item...',
  catalog_row_hint: 'BARANG · GESER SAMPING →',
  catalog_loading_text: 'Lagi memilih item terbaik buat kamu…',
  catalog_empty_title: 'Rak favoritmu lagi disiapkan.',
  catalog_empty_text: 'Produk akan muncul di sini setelah katalog diisi dan dipublikasikan.',
  story_image: 'https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?auto=format&fit=crop&w=1000&q=85',
  story_stamp: 'PRE-LOVED\nWITH LOVE',
  story_eyebrow: 'A LITTLE ABOUT US',
  story_title_one: 'Good style',
  story_title_two: 'deserves a',
  story_title_highlight: 'second life.',
  story_text: 'Preloveday Gee percaya kalau gaya keren nggak harus selalu baru. Kami berburu barang-barang preloved yang masih punya banyak cerita, lalu mempertemukannya dengan pemilik berikutnya.',
  story_button: 'GET TO KNOW US',
  contact_eyebrow: "LET'S BE FRIENDS",
  contact_title_one: 'Found something',
  contact_title_two: 'you',
  contact_title_highlight: 'love?',
  contact_text: 'Untuk tanya ukuran, kondisi, atau sekadar ngobrol soal item favoritmu—DM aja!',
  contact_button: 'SAY HELLO',
  whatsapp_number: '',
  instagram_url: 'https://www.instagram.com/preloveday.gee/',
  footer_tagline: 'PRELOVED FINDS, NEW STORIES.',
  footer_instagram_label: 'INSTAGRAM',
} as const;

export type StoreContent = { -readonly [Key in keyof typeof DEFAULT_STORE_CONTENT]: string };

const heroLineKeys = [
  'hero_line_one',
  'hero_line_two_highlight',
  'hero_line_two_rest',
  'hero_line_three',
] as const;

/**
 * Admin fields expect plain copy. If a settings value contains a copied
 * JavaScript-style `hero_line_*: 'text'` entry, recover the text instead of
 * ever rendering the internal setting key on the storefront.
 */
export function getHeroCopy(content: StoreContent) {
  const parsed: Partial<Record<(typeof heroLineKeys)[number], string>> = {};
  const source = heroLineKeys.map((key) => content[key]).join('\n');
  const entryPattern = /\b(hero_line_one|hero_line_two_highlight|hero_line_two_rest|hero_line_three)\s*:\s*(['"`])([\s\S]*?)\2\s*,?/g;

  for (const match of source.matchAll(entryPattern)) {
    parsed[match[1] as (typeof heroLineKeys)[number]] = match[3].replace(/\\n/g, '\n');
  }

  return Object.fromEntries(heroLineKeys.map((key) => {
    const value = parsed[key] ?? content[key];
    const isRawKey = /^\s*hero_line_(?:one|two_highlight|two_rest|three)\s*$/i.test(value);
    return [key, isRawKey || !value.trim() ? DEFAULT_STORE_CONTENT[key] : value];
  })) as Pick<StoreContent, (typeof heroLineKeys)[number]>;
}
