import { Star, withStars } from './components/Star';
import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, Instagram, Menu, Search, ShoppingBag, Sparkles, X } from 'lucide-react';
import { getCatalog, getPublicSettings, type CatalogProduct } from './lib/catalog';
import ExpandingCards from './components/ExpandingCards';
import Admin from './Admin';
import { DEFAULT_STORE_CONTENT, getHeroCopy, type StoreContent } from './lib/storefront';

const fallbackWhatsApp = import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined;

function App() {
  return window.location.pathname.replace(/\/$/, '') === '/admin' ? <Admin /> : <Storefront />;
}

function Storefront() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreContent>({ ...DEFAULT_STORE_CONTENT });
  const [settingsReady, setSettingsReady] = useState(false);

  useEffect(() => {
    let active = true;
    getCatalog().then((catalog) => {
      if (!active) return;
      if (catalog.error) setLoadError('The catalog isn\'t connected yet. Please check your Supabase settings.');
      else setProducts((catalog.data ?? []) as CatalogProduct[]);
      setLoading(false);
    }).catch(() => {
      if (active) {
        setLoadError('The catalog isn\'t connected yet. Please check your Supabase settings.');
        setLoading(false);
      }
    });
    getPublicSettings().then((site) => {
      if (!active) return;
      if (!site.error) {
        const nextSettings = { ...DEFAULT_STORE_CONTENT, ...site.data } as StoreContent;
        setStoreSettings({ ...nextSettings, instagram_url: nextSettings.instagram_url || DEFAULT_STORE_CONTENT.instagram_url });
      }
      setSettingsReady(true);
    }).catch(() => {
      if (active) setSettingsReady(true);
    });
    return () => { active = false; };
  }, []);

  const whatsappNumber = storeSettings.whatsapp_number || fallbackWhatsApp;
  const heroCopy = getHeroCopy(storeSettings);

  const categories = useMemo(() => [{ id: 'all', label: storeSettings.catalog_all_label }, ...Array.from(new Map(products.filter((product) => product.category_id && product.category_name).map((product) => [product.category_id!, product.category_name!])).entries()).map(([id, label]) => ({ id, label }))], [products, storeSettings.catalog_all_label]);
  const visibleProducts = products.filter((product) => {
    const matchesCategory = filter === 'all' || product.category_id === filter;
    const matchesSearch = `${product.name} ${product.description ?? ''}`.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesSearch;
  });
  const productGroups = useMemo(() => {
    const grouped = new Map<string, { title: string; products: CatalogProduct[] }>();
    for (const product of visibleProducts) {
      const key = product.category_id ?? 'uncategorized';
      const title = product.category_name ?? 'Other';
      if (!grouped.has(key)) grouped.set(key, { title, products: [] });
      grouped.get(key)!.products.push(product);
    }
    return Array.from(grouped.entries()).map(([id, group]) => ({ id, ...group }));
  }, [visibleProducts]);
  const tickerPhrases = storeSettings.ticker_text.split('✳').map((phrase) => phrase.trim()).filter(Boolean);

  return (
    <>
      <div className="announcement">{withStars(storeSettings.announcement)}</div>
      <header className="site-header">
        <a className="wordmark" href="#home" aria-label="Preloveday Gee home">{storeSettings.brand_name}</a>
        <nav className={menuOpen ? 'nav-links nav-open' : 'nav-links'}>
          <a href="#shop" onClick={() => setMenuOpen(false)}>{storeSettings.nav_shop}</a>
          <a href="#story" onClick={() => setMenuOpen(false)}>{storeSettings.nav_story}</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>{storeSettings.nav_contact}</a>
        </nav>
        <div className="header-actions"><a className="icon-link" href="#shop" aria-label="Search products"><Search size={19} /></a><a className="bag-link" href="#shop"><ShoppingBag size={18} /><span>{storeSettings.nav_shop_cta}</span></a><button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Open menu">{menuOpen ? <X /> : <Menu />}</button></div>
      </header>

      <main>
        <section className={settingsReady ? 'hero is-ready' : 'hero is-loading'} id="home" aria-busy={!settingsReady}>
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> {storeSettings.hero_eyebrow}</div>
            <h1>{heroCopy.hero_line_one}<br /><span>{heroCopy.hero_line_two_highlight}</span> {heroCopy.hero_line_two_rest}<br />{heroCopy.hero_line_three}</h1>
            <p>{storeSettings.hero_description}</p>
            <a className="button button-dark" href="#shop">{storeSettings.hero_button} <ArrowRight size={17} /></a>
            <div className="hero-note"><Sparkles size={16} /> {storeSettings.hero_note}</div>
          </div>
          <div className="hero-art" aria-label="Preloved fashion collage">
            <img className="hero-image hero-image-main" fetchPriority="high" decoding="async" src={storeSettings.hero_image_main} alt="Main photo of the shop collection" />
            <img className="hero-image hero-image-small" decoding="async" src={storeSettings.hero_image_small} alt="Featured photo of the shop collection" />
            <div className="hero-sticker"><div>{storeSettings.hero_sticker.split('\n').map((line, index) => <b key={`${line}-${index}`}>{line}</b>)}</div><span><Star /></span></div>
            <div className="hero-caption">{storeSettings.hero_caption}</div>
          </div>
          <a href="#shop" className="scroll-cue"><ArrowDown size={15} /> {storeSettings.scroll_label}</a>
        </section>

        <section className="ticker" aria-label="Brand messages"><div className="ticker-track">{[0, 1].map((copy) => <div className="ticker-group" aria-hidden={copy === 1} key={copy}>{Array.from({ length: 6 }).flatMap((_, round) => tickerPhrases.map((phrase, index) => <span className="ticker-item" key={`${round}-${index}`}><span className="ticker-phrase">{phrase}</span><span className="ticker-star" aria-hidden="true"><Star /></span></span>))}</div>)}</div></section>

        <section className="shop-section" id="shop">
          <div className="section-heading"><div><div className="eyebrow"><span className="eyebrow-line" /> {storeSettings.catalog_eyebrow}</div><h2>{storeSettings.catalog_title_first} <span>{storeSettings.catalog_title_highlight}</span></h2></div><p>{storeSettings.catalog_description}</p></div>
          <div className="shop-toolbar"><div className="filters" aria-label="Catalog filters">{categories.map((category) => <button key={category.id} className={filter === category.id ? 'filter-chip active' : 'filter-chip'} onClick={() => setFilter(category.id)}>{category.label}</button>)}</div><label className="search-box"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={storeSettings.catalog_search_placeholder} /></label></div>
          {loading ? <div className="catalog-message">{storeSettings.catalog_loading_text}</div> : loadError ? <div className="catalog-message error-message">{loadError}<br /><small>Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local.</small></div> : productGroups.length ? <div className="category-shelves">{productGroups.map((group) => <section className="category-shelf" key={group.id}><div className="shelf-heading"><h3>{group.title}<span>.</span></h3><span>{String(group.products.length).padStart(2, '0')} {storeSettings.catalog_row_hint}</span></div><ExpandingCards products={group.products} whatsappNumber={whatsappNumber} /></section>)}</div> : <div className="catalog-message empty-state"><span className="empty-star"><Star /></span><h3>{storeSettings.catalog_empty_title}</h3><p>{storeSettings.catalog_empty_text}</p></div>}
        </section>

        <section className="manifesto" id="story"><div className="manifesto-image"><img src={storeSettings.story_image} loading="lazy" decoding="async" alt="Shop story photo" /><span className="image-stamp">{storeSettings.story_stamp}</span></div><div className="manifesto-copy"><div className="eyebrow"><span className="eyebrow-line" /> {storeSettings.story_eyebrow}</div><h2>{storeSettings.story_title_one}<br />{storeSettings.story_title_two}<br /><span>{storeSettings.story_title_highlight}</span></h2><p>{storeSettings.story_text}</p><a href="#contact" className="text-link">{storeSettings.story_button} <ArrowRight size={16} /></a><div className="manifesto-doodle"><Star /></div></div></section>

        <section className="contact-strip" id="contact"><div><div className="eyebrow"><span className="eyebrow-line" /> {storeSettings.contact_eyebrow}</div><h2>{storeSettings.contact_title_one}<br />{storeSettings.contact_title_two} <span>{storeSettings.contact_title_highlight}</span></h2></div><div className="contact-right"><p>{storeSettings.contact_text}</p><a className="button button-light" href={whatsappNumber ? `https://wa.me/${whatsappNumber.replace(/\D/g, '')}` : storeSettings.instagram_url} target="_blank" rel="noreferrer">{storeSettings.contact_button} <ArrowRight size={17} /></a></div></section>
      </main>

      <footer className="site-footer"><a className="wordmark footer-wordmark" href="#home">{storeSettings.brand_name}</a><p>{storeSettings.footer_tagline} © 2026 {storeSettings.brand_name.toUpperCase()}</p><a className="social-link" href={storeSettings.instagram_url} target="_blank" rel="noreferrer"><Instagram size={18} /> {storeSettings.footer_instagram_label}</a><a className="admin-entry" href="/admin">ADMIN</a></footer>
    </>
  );
}

export default App;
