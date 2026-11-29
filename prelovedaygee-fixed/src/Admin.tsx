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
  { title: 'Header & announcement', fields: [
    { key: 'brand_name', label: 'Brand name' }, { key: 'nav_shop', label: 'Catalog menu' }, { key: 'nav_story', label: 'Story menu' }, { key: 'nav_contact', label: 'Contact menu' }, { key: 'nav_shop_cta', label: 'Shop button label' }, { key: 'announcement', label: 'Announcement bar' },
  ] },
  { title: 'Hero / opening section', fields: [
    { key: 'hero_eyebrow', label: 'Small text above the title' }, { key: 'hero_line_one', label: 'Title line 1' }, { key: 'hero_line_two_highlight', label: 'Title line 2 (accent color)' }, { key: 'hero_line_two_rest', label: 'Title line 2 (continued)' }, { key: 'hero_line_three', label: 'Title line 3' }, { key: 'hero_description', label: 'Hero description', multiline: true }, { key: 'hero_button', label: 'Hero button text' }, { key: 'hero_note', label: 'Small note below the button' }, { key: 'hero_sticker', label: 'Sticker text (one word per line)', multiline: true }, { key: 'hero_caption', label: 'Photo caption text', multiline: true }, { key: 'scroll_label', label: 'Scroll hint text' }, { key: 'ticker_text', label: 'Scrolling text' },
  ] },
  { title: 'Catalog title & text', fields: [
    { key: 'catalog_eyebrow', label: 'Small catalog text' }, { key: 'catalog_title_first', label: 'Catalog title part 1' }, { key: 'catalog_title_highlight', label: 'Catalog title accent part' }, { key: 'catalog_description', label: 'Catalog description', multiline: true }, { key: 'catalog_all_label', label: 'All categories label' }, { key: 'catalog_search_placeholder', label: 'Search box placeholder' }, { key: 'catalog_row_hint', label: 'Category swipe hint' }, { key: 'catalog_loading_text', label: 'Catalog loading text' }, { key: 'catalog_empty_title', label: 'Empty catalog title' }, { key: 'catalog_empty_text', label: 'Empty catalog description', multiline: true },
  ] },
  { title: 'Shop story', fields: [
    { key: 'story_eyebrow', label: 'Small story text' }, { key: 'story_stamp', label: 'Story photo sticker text', multiline: true }, { key: 'story_title_one', label: 'Story title line 1' }, { key: 'story_title_two', label: 'Story title line 2' }, { key: 'story_title_highlight', label: 'Story title accent line' }, { key: 'story_text', label: 'Story description', multiline: true }, { key: 'story_button', label: 'Story button text' },
  ] },
  { title: 'Contact & footer', fields: [
    { key: 'contact_eyebrow', label: 'Small contact text' }, { key: 'contact_title_one', label: 'Contact title line 1' }, { key: 'contact_title_two', label: 'Contact title line 2' }, { key: 'contact_title_highlight', label: 'Contact title accent part' }, { key: 'contact_text', label: 'Contact description', multiline: true }, { key: 'contact_button', label: 'Contact button text' }, { key: 'whatsapp_number', label: 'WhatsApp number (country code, no +)' }, { key: 'instagram_url', label: 'Instagram link' }, { key: 'footer_tagline', label: 'Footer text' }, { key: 'footer_instagram_label', label: 'Instagram link label' },
  ] },
];

const homepageImageFields = [
  { key: 'hero_image_main', label: 'Main hero photo' },
  { key: 'hero_image_small', label: 'Small hero photo' },
  { key: 'story_image', label: 'Shop story photo' },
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
      setNotice('Admin data couldn\'t be loaded. Make sure the migrations and admin access are set up.');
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
    if (error) setNotice('Incorrect email or password.');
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
    if (!productForm.category_id) { setNotice('Create or select a category before saving a product.'); return; }
    setBusy(true); setNotice('');
    const payload = { category_id: productForm.category_id, name: productForm.name.trim(), slug: slugify(productForm.slug || productForm.name), description: productForm.description.trim(), size: productForm.size.trim(), price: Number(productForm.price), sort_order: Number(productForm.sort_order), condition: productForm.condition, availability: productForm.availability, is_published: productForm.is_published };
    const result = editingProduct
      ? await supabase.from('products').update(payload).eq('id', editingProduct.id).select('id').single()
      : await supabase.from('products').insert(payload).select('id').single();
    if (result.error || !result.data) { setNotice(`Product couldn't be saved: ${result.error?.message ?? 'please check the form.'}`); setBusy(false); return; }
    const productId = result.data.id as string;
    for (const original of files) {
      const file = await optimizeImage(original);
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
      const path = `${productId}/${crypto.randomUUID()}-${safeName}`;
      const upload = await supabase.storage.from('product-images').upload(path, file, { upsert: false, cacheControl: '31536000' });
      if (upload.error) { setNotice(`Product saved, but the photo failed to upload: ${upload.error.message}`); setBusy(false); return; }
      const imageUrl = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
      const imageInsert = await supabase.from('product_images').insert({ product_id: productId, image_url: imageUrl, alt_text: payload.name, sort_order: (editingProduct?.product_images.length ?? 0) + files.indexOf(original) });
      if (imageInsert.error) { setNotice(`Product saved, but the photo data failed to save: ${imageInsert.error.message}`); setBusy(false); return; }
    }
    setNotice('Product saved successfully.'); setFiles([]); setBusy(false); await loadAdminData();
  }

  async function deleteProduct(product: ProductRow) {
    if (!window.confirm(`Delete “${product.name}” from the catalog?`)) return;
    const paths = (product.product_images ?? []).map((image) => imageStoragePath(image.image_url)).filter((path): path is string => Boolean(path));
    if (paths.length) await supabase.storage.from('product-images').remove(paths);
    const { error } = await supabase.from('products').delete().eq('id', product.id);
    setNotice(error ? `Couldn't delete: ${error.message}` : 'Product deleted. Its photos were removed too.');
    if (!error) await loadAdminData();
  }

  async function deleteImage(imageId: string, imageUrl: string) {
    if (!window.confirm('Delete this photo from the product?')) return;
    const { error } = await supabase.from('product_images').delete().eq('id', imageId);
    if (error) { setNotice(`Photo couldn't be deleted: ${error.message}`); return; }
    const path = imageStoragePath(imageUrl);
    if (path) await supabase.storage.from('product-images').remove([path]);
    setNotice('Photo deleted.');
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
    setNotice(result.error ? `Category couldn't be saved: ${result.error.message}` : 'Category saved successfully.');
    if (!result.error) { setCategoryForm({ id: '', name: '', slug: '', parent_id: '' }); await loadAdminData(); }
    setBusy(false);
  }

  async function deleteCategory(category: Category) {
    if (!window.confirm(`Delete category “${category.name}”? Products inside it will become uncategorized.`)) return;
    const { error } = await supabase.from('categories').delete().eq('id', category.id);
    setNotice(error ? `Couldn't delete: ${error.message}` : 'Category deleted.');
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
    setNotice(error ? `Settings couldn't be saved: ${error.message}` : 'Shop settings saved successfully.');
    setBusy(false);
  }

  async function uploadHomepageImage(key: keyof StoreContent, originalFile?: File) {
    if (!originalFile) return;
    setBusy(true); setNotice('Uploading photo…');
    const file = await optimizeImage(originalFile, 1800);
    const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
    const path = `homepage/${key}/${crypto.randomUUID()}-${safeName}`;
    const { error } = await supabase.storage.from('site-assets').upload(path, file, { upsert: false, cacheControl: '31536000' });
    if (error) { setNotice(`Photo failed to upload: ${error.message}. Make sure the homepage photo migration has been run.`); setBusy(false); return; }
    const publicUrl = supabase.storage.from('site-assets').getPublicUrl(path).data.publicUrl;
    const oldMarker = '/storage/v1/object/public/site-assets/';
    const oldUrl = settings[key];
    const oldPath = oldUrl.includes(oldMarker) ? decodeURIComponent(oldUrl.split(oldMarker)[1]) : null;
    setSettings((current) => ({ ...current, [key]: publicUrl }));
    if (oldPath) setPendingAssetDeletes((current) => [...current, oldPath]);
    setNotice('Photo uploaded. Press SAVE SETTINGS to show it on the homepage.');
    setBusy(false);
  }

  if (checking) return <main className="admin-screen"><p>Checking admin access…</p></main>;
  if (!user) return <main className="admin-screen"><form className="admin-login" onSubmit={login}><a href="/" className="admin-back"><ArrowLeft size={16} /> VIEW SHOP</a><div className="admin-eyebrow">PRELOVEDAY GEE · ADMIN</div><h1>Sign in to<br /><span>your shop.</span></h1><p>Use the admin email and password created in Supabase Authentication.</p><label>Email<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label><button className="admin-primary" disabled={busy}>{busy ? 'Checking…' : 'SIGN IN'}</button>{notice && <div className="admin-notice">{notice}</div>}</form></main>;
  if (!isAdmin) return <main className="admin-screen"><section className="admin-login"><a href="/" className="admin-back"><ArrowLeft size={16} /> VIEW SHOP</a><div className="admin-eyebrow">PRELOVEDAY GEE · ADMIN</div><h1>Access not<br /><span>enabled yet.</span></h1><p>This account isn't registered as an admin. Add the account's User ID to the Supabase `admin_users` table, then sign out and sign in again.</p><button className="admin-primary" onClick={logout}>SIGN OUT</button></section></main>;

  return <main className="admin-screen admin-dashboard">
    <header className="admin-topbar"><a className="admin-brand" href="/">preloveday<span>gee.</span><small>ADMIN</small></a><div><span>{user.email}</span><button onClick={logout}><LogOut size={15} /> Sign out</button></div></header>
    <section className="admin-heading"><div><div className="admin-eyebrow">YOUR SHOP, YOUR RULES</div><h1>Welcome<span>!</span></h1><p>Add items, upload photos, and manage how your shop looks from here.</p></div><a href="/" className="admin-preview">VIEW SHOP <ArrowLeft size={15} /></a></section>
    <nav className="admin-tabs">{(['products', 'categories', 'settings'] as const).map((item) => <button className={tab === item ? 'selected' : ''} onClick={() => setTab(item)} key={item}>{item === 'products' ? 'PRODUCTS' : item === 'categories' ? 'CATEGORIES' : 'SHOP SETTINGS'}</button>)}</nav>
    {notice && <div className="admin-notice dashboard-notice">{notice}<button aria-label="Close message" onClick={() => setNotice('')}><X size={14} /></button></div>}

    {tab === 'products' && <div className="admin-columns">
      <section className="admin-panel"><div className="panel-title"><div><div className="admin-eyebrow">CATALOG</div><h2>Product list <span>({products.length})</span></h2></div><button className="admin-primary compact" onClick={startNewProduct}><Plus size={16} /> ADD PRODUCT</button></div>
        <div className="admin-product-list">{products.map((product) => { const cover = product.product_images?.[0]?.image_url; return <article className="admin-product-row" key={product.id}><div className="admin-thumb">{cover && <img src={cover} alt="" />}</div><div className="admin-row-info"><strong>{product.name}</strong><span>ORDER {product.sort_order} · {product.availability === 'sold' ? 'SOLD' : 'AVAILABLE'} · {product.is_published ? 'LIVE' : 'DRAFT'}</span></div><button aria-label={`Edit ${product.name}`} onClick={() => editProduct(product)}><Pencil size={16} /></button><button aria-label={`Delete ${product.name}`} onClick={() => void deleteProduct(product)}><Trash2 size={16} /></button></article>; })}{!products.length && <p className="admin-muted">No products yet. Add your first product on the side.</p>}</div>
      </section>
      <section className="admin-panel admin-editor"><div className="admin-eyebrow">{editingProduct ? 'EDIT ITEM' : 'NEW ITEM'}</div><h2>{editingProduct ? 'Update product' : 'Add product'}</h2><form onSubmit={saveProduct} className="admin-form">
        <label>Item name<input value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value, slug: editingProduct ? productForm.slug : slugify(e.target.value) })} required /></label>
        <label>Slug / short URL<input value={productForm.slug} onChange={(e) => setProductForm({ ...productForm, slug: e.target.value })} placeholder="black-cardigan" required /></label>
        <label>Category<select value={productForm.category_id} onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value, sort_order: String(products.filter((product) => product.category_id === e.target.value && product.id !== editingProduct?.id).length + 1) })} required><option value="">Select a category</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select></label>
        <label>Display order <small className="field-help">1 shows first within its category</small><input type="number" min="1" step="1" value={productForm.sort_order} onChange={(e) => setProductForm({ ...productForm, sort_order: e.target.value })} required /></label>
        <div className="admin-form-row"><label>Price (Rp)<input type="number" min="0" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} required /></label><label>Size<input value={productForm.size} onChange={(e) => setProductForm({ ...productForm, size: e.target.value })} placeholder="M / one size" /></label></div>
        <label>Condition<select value={productForm.condition} onChange={(e) => setProductForm({ ...productForm, condition: e.target.value as ProductCondition })}><option value="like_new">Like new</option><option value="very_good">Very good</option><option value="good">Good</option></select></label>
        <label>Status<select value={productForm.availability} onChange={(e) => setProductForm({ ...productForm, availability: e.target.value as Availability })}><option value="available">Available</option><option value="sold">Sold</option></select></label>
        <label>Description<textarea rows={3} value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} /></label>
        <label className="file-picker"><ImagePlus size={19} /><span>{files.length ? `${files.length} photo(s) selected` : 'Choose product photos'}</span><small>JPG, PNG, WEBP</small><input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} /></label>
        {editingProduct?.product_images?.length ? <div className="existing-images">{editingProduct.product_images.map((image) => <div className="existing-image" key={image.id}><img src={image.image_url} alt={image.alt_text ?? 'Product photo'} /><button type="button" aria-label="Delete photo" onClick={() => void deleteImage(image.id, image.image_url)}><X size={13} /></button></div>)}<small>New photos will be added after saving.</small></div> : null}
        <label className="publish-check"><input type="checkbox" checked={productForm.is_published} onChange={(e) => setProductForm({ ...productForm, is_published: e.target.checked })} /> Show in catalog</label>
        <div className="admin-form-actions"><button className="admin-primary" disabled={busy}><Save size={15} /> {busy ? 'SAVING…' : 'SAVE PRODUCT'}</button>{editingProduct && <button type="button" className="admin-secondary" onClick={startNewProduct}>CANCEL EDIT</button>}</div>
      </form></section>
    </div>}

    {tab === 'categories' && <div className="admin-columns category-columns"><section className="admin-panel"><div className="admin-eyebrow">CATALOG</div><h2>Categories & subcategories</h2><p className="admin-muted">Example: category “Tops”, with subcategories “Sweater” and “Crop top”.</p>{categories.map((category) => <div className="category-row" key={category.id}><div><strong>{category.name}</strong><small>{category.parent_id ? `Subcategory of ${categories.find((item) => item.id === category.parent_id)?.name ?? 'category'}` : 'Main category'} · {category.slug}</small></div><button onClick={() => setCategoryForm({ id: category.id, name: category.name, slug: category.slug, parent_id: category.parent_id ?? '' })}><Pencil size={15} /></button><button onClick={() => void deleteCategory(category)}><Trash2 size={15} /></button></div>)}</section><section className="admin-panel"><div className="admin-eyebrow">{categoryForm.id ? 'EDIT CATEGORY' : 'NEW CATEGORY'}</div><h2>{categoryForm.id ? 'Edit category' : 'Add category'}</h2><form className="admin-form" onSubmit={saveCategory}><label>Name<input value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value, slug: categoryForm.id ? categoryForm.slug : slugify(e.target.value) })} required placeholder="Sweater" /></label><label>Slug<input value={categoryForm.slug} onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value })} required /></label><label>Parent category<select value={categoryForm.parent_id} onChange={(e) => setCategoryForm({ ...categoryForm, parent_id: e.target.value })}><option value="">Make it a main category</option>{categories.filter((category) => category.id !== categoryForm.id && !category.parent_id).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><div className="admin-form-actions"><button className="admin-primary" disabled={busy}><Save size={15} /> SAVE CATEGORY</button>{categoryForm.id && <button className="admin-secondary" type="button" onClick={() => setCategoryForm({ id: '', name: '', slug: '', parent_id: '' })}>CANCEL</button>}</div></form></section></div>}

    {tab === 'settings' && <section className="admin-panel settings-panel"><div className="admin-eyebrow">HOMEPAGE CONTENT</div><h2>Edit text & photos</h2><p className="admin-muted">Edit the homepage text and upload photos here. Changes appear after you press save.</p><form className="admin-form settings-form" onSubmit={saveSettings}>
      {settingGroups.map((group) => <section className="setting-group" key={group.title}><h3>{group.title}</h3><div className="setting-fields">{group.fields.map(({ key, label, multiline }) => <label key={key}>{label}{multiline ? <textarea rows={key === 'story_text' || key === 'catalog_empty_text' ? 4 : 3} value={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} /> : <input value={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />}</label>)}</div></section>)}
      <section className="setting-group"><h3>Homepage photos</h3><div className="homepage-image-fields">{homepageImageFields.map(({ key, label }) => <div className="homepage-image-setting" key={key}><strong>{label}</strong><img src={settings[key]} alt={`Preview of ${label.toLowerCase()}`} /><label className="file-picker"><ImagePlus size={19} /><span>Choose a new photo</span><small>JPG, PNG, WEBP</small><input type="file" accept="image/*" onChange={(e) => void uploadHomepageImage(key, e.target.files?.[0])} /></label></div>)}</div></section>
      <button className="admin-primary" disabled={busy}><Save size={15} /> {busy ? 'SAVING…' : 'SAVE SETTINGS'}</button>
    </form></section>}
  </main>;
}
