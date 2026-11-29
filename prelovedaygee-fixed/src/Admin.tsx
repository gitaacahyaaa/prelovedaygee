import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ImagePlus, LogOut, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import type { Availability, CatalogProduct, ProductCondition } from './lib/catalog';
import { DEFAULT_STORE_CONTENT, type StoreContent } from './lib/storefront';
import { optimizeImage } from './lib/image';
import './admin.css';

type Category = { id: string; name: string; slug: string; parent_id: string | null; is_active: boolean };
type ProductRow = Omit<CatalogProduct, 'category_name'> & { is_published: boolean };
const settingGroups: { title: string; fields: { key: keyof StoreContent; label: string; multiline?: boolean }[] }[] = [
  { title: 'Header & pengumuman', fields: [
    { key: 'brand_name', label: 'Nama brand' }, { key: 'nav_shop', label: 'Menu katalog' }, { key: 'nav_story', label: 'Menu cerita' }, { key: 'nav_contact', label: 'Menu kontak' }, { key: 'nav_shop_cta', label: 'Label tombol shop' }, { key: 'announcement', label: 'Bar pengumuman' },
  ] },
  { title: 'Hero / bagian pembuka', fields: [
    { key: 'hero_eyebrow', label: 'Teks kecil di atas judul' }, { key: 'hero_line_one', label: 'Judul baris 1' }, { key: 'hero_line_two_highlight', label: 'Judul baris 2 (warna aksen)' }, { key: 'hero_line_two_rest', label: 'Judul baris 2 (lanjutan)' }, { key: 'hero_line_three', label: 'Judul baris 3' }, { key: 'hero_description', label: 'Deskripsi hero', multiline: true }, { key: 'hero_button', label: 'Teks tombol hero' }, { key: 'hero_note', label: 'Catatan kecil bawah tombol' }, { key: 'hero_sticker', label: 'Teks stiker (tiap baris satu baris)', multiline: true }, { key: 'hero_caption', label: 'Teks caption foto', multiline: true }, { key: 'scroll_label', label: 'Teks petunjuk scroll' }, { key: 'ticker_text', label: 'Teks berjalan' },
  ] },
  { title: 'Judul & teks katalog', fields: [
    { key: 'catalog_eyebrow', label: 'Teks kecil katalog' }, { key: 'catalog_title_first', label: 'Judul katalog bagian 1' }, { key: 'catalog_title_highlight', label: 'Judul katalog bagian aksen' }, { key: 'catalog_description', label: 'Deskripsi katalog', multiline: true }, { key: 'catalog_all_label', label: 'Label semua kategori' }, { key: 'catalog_search_placeholder', label: 'Petunjuk kolom pencarian' }, { key: 'catalog_row_hint', label: 'Petunjuk geser kategori' }, { key: 'catalog_loading_text', label: 'Teks saat katalog dimuat' }, { key: 'catalog_empty_title', label: 'Judul katalog kosong' }, { key: 'catalog_empty_text', label: 'Deskripsi katalog kosong', multiline: true },
  ] },
  { title: 'Cerita toko', fields: [
    { key: 'story_eyebrow', label: 'Teks kecil cerita' }, { key: 'story_stamp', label: 'Teks stiker foto cerita', multiline: true }, { key: 'story_title_one', label: 'Judul cerita baris 1' }, { key: 'story_title_two', label: 'Judul cerita baris 2' }, { key: 'story_title_highlight', label: 'Judul cerita baris aksen' }, { key: 'story_text', label: 'Deskripsi cerita', multiline: true }, { key: 'story_button', label: 'Teks tombol cerita' },
  ] },
  { title: 'Kontak & footer', fields: [
    { key: 'contact_eyebrow', label: 'Teks kecil kontak' }, { key: 'contact_title_one', label: 'Judul kontak baris 1' }, { key: 'contact_title_two', label: 'Judul kontak baris 2' }, { key: 'contact_title_highlight', label: 'Judul kontak bagian aksen' }, { key: 'contact_text', label: 'Deskripsi kontak', multiline: true }, { key: 'contact_button', label: 'Teks tombol kontak' }, { key: 'whatsapp_number', label: 'Nomor WhatsApp (kode negara, tanpa +)' }, { key: 'instagram_url', label: 'Link Instagram' }, { key: 'footer_tagline', label: 'Teks footer' }, { key: 'footer_instagram_label', label: 'Label tautan Instagram' },
  ] },
];

const homepageImageFields = [
  { key: 'hero_image_main', label: 'Foto hero utama' },
  { key: 'hero_image_small', label: 'Foto hero kecil' },
  { key: 'story_image', label: 'Foto cerita toko' },
] as const;

const slugify = (value: string) => value.toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const imageStoragePath = (url: string) => {
  const marker = '/storage/v1/object/public/product-images/';
  const position = url.indexOf(marker);
  return position < 0 ? null : decodeURIComponent(url.slice(position + marker.length));
};

export default function Admin() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [settings, setSettings] = useState<StoreContent>({ ...DEFAULT_STORE_CONTENT });
  const [tab, setTab] = useState<'products' | 'categories' | 'settings'>('products');
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [productForm, setProductForm] = useState({ category_id: '', name: '', slug: '', description: '', size: '', price: '', sort_order: '1', condition: 'good' as ProductCondition, availability: 'available' as Availability, is_published: true });
  const [categoryForm, setCategoryForm] = useState({ id: '', name: '', slug: '', parent_id: '' });
  const [files, setFiles] = useState<File[]>([]);
  const [pendingAssetDeletes, setPendingAssetDeletes] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const checkAdmin = useCallback(async (currentUser: User | null) => {
    setUser(currentUser);
    if (!currentUser) {
      setIsAdmin(false);
      setChecking(false);
      return;
    }
    const { data, error } = await supabase.from('admin_users').select('user_id').eq('user_id', currentUser.id).maybeSingle();
    setIsAdmin(Boolean(data && !error));
    setChecking(false);
  }, []);

  const loadAdminData = useCallback(async () => {
    const [categoryResult, productResult, settingsResult] = await Promise.all([
      supabase.from('categories').select('id,name,slug,parent_id,is_active').order('sort_order'),
      supabase.from('products').select('id,category_id,name,slug,description,size,price,sort_order,condition,availability,is_published,product_images(id,image_url,alt_text,sort_order)').order('category_id').order('sort_order').order('created_at', { ascending: false }),
      supabase.from('site_settings').select('key,value'),
    ]);
    if (categoryResult.error || productResult.error || settingsResult.error) {
      setNotice('Data admin belum bisa dimuat. Pastikan migration dan akses admin sudah disiapkan.');
      return;
    }
    setCategories((categoryResult.data ?? []) as Category[]);
    setProducts((productResult.data ?? []) as ProductRow[]);
    const next: StoreContent = { ...DEFAULT_STORE_CONTENT };
    for (const row of settingsResult.data ?? []) {
      if (row.key in next) next[row.key as keyof StoreContent] = String(row.value ?? '');
    }
    if (!next.instagram_url) next.instagram_url = DEFAULT_STORE_CONTENT.instagram_url;
    setSettings(next);
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => checkAdmin(data.session?.user ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      void checkAdmin(session?.user ?? null);
    });
    return () => listener.subscription.unsubscribe();
  }, [checkAdmin]);

  useEffect(() => {
    if (isAdmin) void loadAdminData();
  }, [isAdmin, loadAdminData]);

  async function login(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setNotice('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setNotice('Email atau password belum cocok.');
    setBusy(false);
  }

  async function logout() {
    await supabase.auth.signOut();
    setIsAdmin(false); setUser(null);
  }

  function startNewProduct() {
    setEditingProduct(null);
    setFiles([]);
    const categoryId = categories[0]?.id ?? '';
    setProductForm({ category_id: categoryId, name: '', slug: '', description: '', size: '', price: '', sort_order: String(products.filter((product) => product.category_id === categoryId).length + 1), condition: 'good', availability: 'available', is_published: true });
  }

  function editProduct(product: ProductRow) {
    setEditingProduct(product);
    setFiles([]);
    setProductForm({ category_id: product.category_id ?? '', name: product.name, slug: product.slug, description: product.description ?? '', size: product.size ?? '', price: String(product.price), sort_order: String(product.sort_order), condition: product.condition, availability: product.availability, is_published: product.is_published });
    document.querySelector('.admin-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function saveProduct(event: FormEvent) {
    event.preventDefault();
    if (!productForm.category_id) { setNotice('Buat atau pilih kategori dulu sebelum menyimpan produk.'); return; }
    setBusy(true); setNotice('');
    const payload = { category_id: productForm.category_id, name: productForm.name.trim(), slug: slugify(productForm.slug || productForm.name), description: productForm.description.trim(), size: productForm.size.trim(), price: Number(productForm.price), sort_order: Number(productForm.sort_order), condition: productForm.condition, availability: productForm.availability, is_published: productForm.is_published };
    const result = editingProduct
      ? await supabase.from('products').update(payload).eq('id', editingProduct.id).select('id').single()
      : await supabase.from('products').insert(payload).select('id').single();
    if (result.error || !result.data) { setNotice(`Produk gagal disimpan: ${result.error?.message ?? 'periksa isian.'}`); setBusy(false); return; }
    const productId = result.data.id as string;
    for (const original of files) {
      const file = await optimizeImage(original);
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
      const path = `${productId}/${crypto.randomUUID()}-${safeName}`;
      const upload = await supabase.storage.from('product-images').upload(path, file, { upsert: false, cacheControl: '31536000' });
      if (upload.error) { setNotice(`Produk tersimpan, tetapi foto gagal diunggah: ${upload.error.message}`); setBusy(false); return; }
      const imageUrl = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
      const imageInsert = await supabase.from('product_images').insert({ product_id: productId, image_url: imageUrl, alt_text: payload.name, sort_order: (editingProduct?.product_images.length ?? 0) + files.indexOf(original) });
      if (imageInsert.error) { setNotice(`Produk tersimpan, tetapi data foto gagal disimpan: ${imageInsert.error.message}`); setBusy(false); return; }
    }
    setNotice('Produk berhasil disimpan.'); setFiles([]); setBusy(false); await loadAdminData();
  }

  async function deleteProduct(product: ProductRow) {
    if (!window.confirm(`Hapus “${product.name}” dari katalog?`)) return;
    const paths = (product.product_images ?? []).map((image) => imageStoragePath(image.image_url)).filter((path): path is string => Boolean(path));
    if (paths.length) await supabase.storage.from('product-images').remove(paths);
    const { error } = await supabase.from('products').delete().eq('id', product.id);
    setNotice(error ? `Gagal menghapus: ${error.message}` : 'Produk dihapus. Foto database ikut terhapus.');
    if (!error) await loadAdminData();
  }

  async function deleteImage(imageId: string, imageUrl: string) {
    if (!window.confirm('Hapus foto ini dari produk?')) return;
    const { error } = await supabase.from('product_images').delete().eq('id', imageId);
    if (error) { setNotice(`Foto gagal dihapus: ${error.message}`); return; }
    const path = imageStoragePath(imageUrl);
    if (path) await supabase.storage.from('product-images').remove([path]);
    setNotice('Foto berhasil dihapus.');
    await loadAdminData();
    if (editingProduct) {
      const updated = await supabase.from('products').select('id,category_id,name,slug,description,size,price,sort_order,condition,availability,is_published,product_images(id,image_url,alt_text,sort_order)').eq('id', editingProduct.id).single();
      if (updated.data) setEditingProduct(updated.data as ProductRow);
    }
  }

  async function saveCategory(event: FormEvent) {
    event.preventDefault(); setBusy(true); setNotice('');
    const payload = { name: categoryForm.name.trim(), slug: slugify(categoryForm.slug || categoryForm.name), parent_id: categoryForm.parent_id || null, is_active: true };
    const result = categoryForm.id
      ? await supabase.from('categories').update(payload).eq('id', categoryForm.id)
      : await supabase.from('categories').insert(payload);
    setNotice(result.error ? `Kategori gagal disimpan: ${result.error.message}` : 'Kategori berhasil disimpan.');
    if (!result.error) { setCategoryForm({ id: '', name: '', slug: '', parent_id: '' }); await loadAdminData(); }
    setBusy(false);
  }

  async function deleteCategory(category: Category) {
    if (!window.confirm(`Hapus kategori “${category.name}”? Produk di dalamnya akan menjadi tanpa kategori.`)) return;
    const { error } = await supabase.from('categories').delete().eq('id', category.id);
    setNotice(error ? `Gagal menghapus: ${error.message}` : 'Kategori dihapus.');
    if (!error) await loadAdminData();
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault(); setBusy(true); setNotice('');
    const rows = Object.entries(settings).map(([key, value]) => ({ key, value, is_public: true }));
    const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
    if (!error && pendingAssetDeletes.length) {
      await supabase.storage.from('site-assets').remove(pendingAssetDeletes);
      setPendingAssetDeletes([]);
    }
    setNotice(error ? `Pengaturan gagal disimpan: ${error.message}` : 'Pengaturan toko berhasil disimpan.');
    setBusy(false);
  }

  async function uploadHomepageImage(key: keyof StoreContent, originalFile?: File) {
    if (!originalFile) return;
    setBusy(true); setNotice('Mengunggah foto…');
    const file = await optimizeImage(originalFile, 1800);
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    const path = `homepage/${key}/${crypto.randomUUID()}-${safeName}`;
    const { error } = await supabase.storage.from('site-assets').upload(path, file, { upsert: false, cacheControl: '31536000' });
    if (error) { setNotice(`Foto gagal diunggah: ${error.message}. Pastikan migration foto beranda sudah dijalankan.`); setBusy(false); return; }
    const publicUrl = supabase.storage.from('site-assets').getPublicUrl(path).data.publicUrl;
    const oldMarker = '/storage/v1/object/public/site-assets/';
    const oldUrl = settings[key];
    const oldPath = oldUrl.includes(oldMarker) ? decodeURIComponent(oldUrl.split(oldMarker)[1]) : null;
    setSettings((current) => ({ ...current, [key]: publicUrl }));
    if (oldPath) setPendingAssetDeletes((current) => [...current, oldPath]);
    setNotice('Foto terunggah. Tekan SIMPAN PENGATURAN untuk menampilkannya di beranda.');
    setBusy(false);
  }

  if (checking) return <main className="admin-screen"><p>Memeriksa akses admin…</p></main>;
  if (!user) return <main className="admin-screen"><form className="admin-login" onSubmit={login}><a href="/" className="admin-back"><ArrowLeft size={16} /> LIHAT TOKO</a><div className="admin-eyebrow">PRELOVEDAY GEE · ADMIN</div><h1>Masuk ke<br /><span>ruang toko.</span></h1><p>Gunakan email dan password admin yang dibuat di Supabase Authentication.</p><label>Email<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label><button className="admin-primary" disabled={busy}>{busy ? 'Memeriksa…' : 'MASUK'}</button>{notice && <div className="admin-notice">{notice}</div>}</form></main>;
  if (!isAdmin) return <main className="admin-screen"><section className="admin-login"><a href="/" className="admin-back"><ArrowLeft size={16} /> LIHAT TOKO</a><div className="admin-eyebrow">PRELOVEDAY GEE · ADMIN</div><h1>Akses belum<br /><span>diaktifkan.</span></h1><p>Akun ini belum terdaftar sebagai admin. Tambahkan User ID akun di tabel `admin_users` Supabase, lalu keluar dan masuk lagi.</p><button className="admin-primary" onClick={logout}>KELUAR</button></section></main>;

  return <main className="admin-screen admin-dashboard">
    <header className="admin-topbar"><a className="admin-brand" href="/">preloveday<span>gee.</span><small>ADMIN</small></a><div><span>{user.email}</span><button onClick={logout}><LogOut size={15} /> Keluar</button></div></header>
    <section className="admin-heading"><div><div className="admin-eyebrow">TOKO KAMU, KAMU YANG ATUR</div><h1>Selamat datang<span>!</span></h1><p>Tambah barang, unggah foto, dan atur tampilan toko dari sini.</p></div><a href="/" className="admin-preview">LIHAT TOKO <ArrowLeft size={15} /></a></section>
    <nav className="admin-tabs">{(['products', 'categories', 'settings'] as const).map((item) => <button className={tab === item ? 'selected' : ''} onClick={() => setTab(item)} key={item}>{item === 'products' ? 'PRODUK' : item === 'categories' ? 'KATEGORI' : 'PENGATURAN TOKO'}</button>)}</nav>
    {notice && <div className="admin-notice dashboard-notice">{notice}<button aria-label="Tutup pesan" onClick={() => setNotice('')}><X size={14} /></button></div>}

    {tab === 'products' && <div className="admin-columns">
      <section className="admin-panel"><div className="panel-title"><div><div className="admin-eyebrow">KATALOG</div><h2>Daftar produk <span>({products.length})</span></h2></div><button className="admin-primary compact" onClick={startNewProduct}><Plus size={16} /> TAMBAH PRODUK</button></div>
        <div className="admin-product-list">{products.map((product) => { const cover = product.product_images?.[0]?.image_url; return <article className="admin-product-row" key={product.id}><div className="admin-thumb">{cover && <img src={cover} alt="" />}</div><div className="admin-row-info"><strong>{product.name}</strong><span>URUTAN {product.sort_order} · {product.availability === 'sold' ? 'SOLD' : 'AVAILABLE'} · {product.is_published ? 'TAYANG' : 'DRAFT'}</span></div><button aria-label={`Edit ${product.name}`} onClick={() => editProduct(product)}><Pencil size={16} /></button><button aria-label={`Hapus ${product.name}`} onClick={() => void deleteProduct(product)}><Trash2 size={16} /></button></article>; })}{!products.length && <p className="admin-muted">Belum ada produk. Tambahkan produk pertamamu di samping.</p>}</div>
      </section>
      <section className="admin-panel admin-editor"><div className="admin-eyebrow">{editingProduct ? 'EDIT BARANG' : 'BARANG BARU'}</div><h2>{editingProduct ? 'Perbarui produk' : 'Tambah produk'}</h2><form onSubmit={saveProduct} className="admin-form">
        <label>Nama barang<input value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value, slug: editingProduct ? productForm.slug : slugify(e.target.value) })} required /></label>
        <label>Slug / alamat singkat<input value={productForm.slug} onChange={(e) => setProductForm({ ...productForm, slug: e.target.value })} placeholder="cardigan-hitam" required /></label>
        <label>Kategori<select value={productForm.category_id} onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value, sort_order: String(products.filter((product) => product.category_id === e.target.value && product.id !== editingProduct?.id).length + 1) })} required><option value="">Pilih kategori</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
        <label>Urutan tampil <small className="field-help">1 tampil paling awal di dalam kategorinya</small><input type="number" min="1" step="1" value={productForm.sort_order} onChange={(e) => setProductForm({ ...productForm, sort_order: e.target.value })} required /></label>
        <div className="admin-form-row"><label>Harga (Rp)<input type="number" min="0" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} required /></label><label>Ukuran<input value={productForm.size} onChange={(e) => setProductForm({ ...productForm, size: e.target.value })} placeholder="M / all size" /></label></div>
        <label>Kondisi<select value={productForm.condition} onChange={(e) => setProductForm({ ...productForm, condition: e.target.value as ProductCondition })}><option value="like_new">Like new</option><option value="very_good">Very good</option><option value="good">Good</option></select></label>
        <label>Status<select value={productForm.availability} onChange={(e) => setProductForm({ ...productForm, availability: e.target.value as Availability })}><option value="available">Tersedia</option><option value="sold">Terjual</option></select></label>
        <label>Deskripsi<textarea rows={3} value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} /></label>
        <label className="file-picker"><ImagePlus size={19} /><span>{files.length ? `${files.length} foto dipilih` : 'Pilih foto produk'}</span><small>JPG, PNG, WEBP</small><input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} /></label>
        {editingProduct?.product_images?.length ? <div className="existing-images">{editingProduct.product_images.map((image) => <div className="existing-image" key={image.id}><img src={image.image_url} alt={image.alt_text ?? 'Foto produk'} /><button type="button" aria-label="Hapus foto" onClick={() => void deleteImage(image.id, image.image_url)}><X size={13} /></button></div>)}<small>Foto baru akan ditambahkan setelah disimpan.</small></div> : null}
        <label className="publish-check"><input type="checkbox" checked={productForm.is_published} onChange={(e) => setProductForm({ ...productForm, is_published: e.target.checked })} /> Tampilkan di katalog</label>
        <div className="admin-form-actions"><button className="admin-primary" disabled={busy}><Save size={15} /> {busy ? 'MENYIMPAN…' : 'SIMPAN PRODUK'}</button>{editingProduct && <button type="button" className="admin-secondary" onClick={startNewProduct}>BATAL EDIT</button>}</div>
      </form></section>
    </div>}

    {tab === 'categories' && <div className="admin-columns category-columns"><section className="admin-panel"><div className="admin-eyebrow">KATALOG</div><h2>Kategori & subkategori</h2><p className="admin-muted">Contoh: kategori “Atasan”, dengan subkategori “Sweater” dan “Crop top”.</p>{categories.map((category) => <div className="category-row" key={category.id}><div><strong>{category.name}</strong><small>{category.parent_id ? `Subkategori dari ${categories.find((item) => item.id === category.parent_id)?.name ?? 'kategori'}` : 'Kategori utama'} · {category.slug}</small></div><button onClick={() => setCategoryForm({ id: category.id, name: category.name, slug: category.slug, parent_id: category.parent_id ?? '' })}><Pencil size={15} /></button><button onClick={() => void deleteCategory(category)}><Trash2 size={15} /></button></div>)}</section><section className="admin-panel"><div className="admin-eyebrow">{categoryForm.id ? 'UBAH KATEGORI' : 'KATEGORI BARU'}</div><h2>{categoryForm.id ? 'Edit kategori' : 'Tambah kategori'}</h2><form className="admin-form" onSubmit={saveCategory}><label>Nama<input value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value, slug: categoryForm.id ? categoryForm.slug : slugify(e.target.value) })} required placeholder="Sweater" /></label><label>Slug<input value={categoryForm.slug} onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value })} required /></label><label>Induk kategori<select value={categoryForm.parent_id} onChange={(e) => setCategoryForm({ ...categoryForm, parent_id: e.target.value })}><option value="">Jadikan kategori utama</option>{categories.filter((category) => category.id !== categoryForm.id && !category.parent_id).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><div className="admin-form-actions"><button className="admin-primary" disabled={busy}><Save size={15} /> SIMPAN KATEGORI</button>{categoryForm.id && <button className="admin-secondary" type="button" onClick={() => setCategoryForm({ id: '', name: '', slug: '', parent_id: '' })}>BATAL</button>}</div></form></section></div>}

    {tab === 'settings' && <section className="admin-panel settings-panel"><div className="admin-eyebrow">KONTEN BERANDA</div><h2>Ubah teks & foto</h2><p className="admin-muted">Edit teks beranda dan unggah foto di sini. Perubahan tampil setelah kamu menekan simpan.</p><form className="admin-form settings-form" onSubmit={saveSettings}>
      {settingGroups.map((group) => <section className="setting-group" key={group.title}><h3>{group.title}</h3><div className="setting-fields">{group.fields.map(({ key, label, multiline }) => <label key={key}>{label}{multiline ? <textarea rows={key === 'story_text' || key === 'catalog_empty_text' ? 4 : 3} value={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} /> : <input value={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />}</label>)}</div></section>)}
      <section className="setting-group"><h3>Foto beranda</h3><div className="homepage-image-fields">{homepageImageFields.map(({ key, label }) => <div className="homepage-image-setting" key={key}><strong>{label}</strong><img src={settings[key]} alt={`Pratinjau ${label.toLowerCase()}`} /><label className="file-picker"><ImagePlus size={19} /><span>Pilih foto baru</span><small>JPG, PNG, WEBP</small><input type="file" accept="image/*" onChange={(e) => void uploadHomepageImage(key, e.target.files?.[0])} /></label></div>)}</div></section>
      <button className="admin-primary" disabled={busy}><Save size={15} /> {busy ? 'MENYIMPAN…' : 'SIMPAN PENGATURAN'}</button>
    </form></section>}
  </main>;
}
