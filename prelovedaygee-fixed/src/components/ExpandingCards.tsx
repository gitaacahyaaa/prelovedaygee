import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import type { CatalogProduct } from '../lib/catalog';

type Props = { products: CatalogProduct[]; whatsappNumber?: string };

const formatPrice = (price: number) => new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 0,
}).format(price);

function orderUrl(phone: string | undefined, product: CatalogProduct) {
  if (!phone || product.availability !== 'available') return null;
  const message = `Hi, I'd like to ask about ${product.name} (${product.slug}).`;
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

export default function ExpandingCards({ products, whatsappNumber }: Props) {
  const [detailProduct, setDetailProduct] = useState<CatalogProduct | null>(null);
  const [imageIndex, setImageIndex] = useState(0);

  useEffect(() => {
    if (!detailProduct) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDetailProduct(null);
      if (event.key === 'ArrowRight') setImageIndex((current) => (current + 1) % Math.max(detailProduct.product_images.length, 1));
      if (event.key === 'ArrowLeft') setImageIndex((current) => (current - 1 + Math.max(detailProduct.product_images.length, 1)) % Math.max(detailProduct.product_images.length, 1));
    };
    document.addEventListener('keydown', onKeyDown);
    document.body.classList.add('detail-open');
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('detail-open');
    };
  }, [detailProduct]);

  if (!products.length) return null;

  const selectedImage = detailProduct?.product_images?.[imageIndex];
  const detailOrder = detailProduct ? orderUrl(whatsappNumber, detailProduct) : null;

  return <>
    <div className="product-gallery" aria-label="Product catalog">
      {products.map((product, index) => {
        const sold = product.availability === 'sold';
        const image = [...(product.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
        return <article className={`product-tile${sold ? ' is-sold' : ''}`} key={product.id}>
          <button
            className="product-tile-trigger"
            type="button"
            disabled={sold}
            aria-label={sold ? `${product.name}, sold` : `View details for ${product.name}`}
            onClick={() => { setDetailProduct(product); setImageIndex(0); }}
          >
            <span className="product-tile-image">
              {image ? <img src={image.image_url} alt={image.alt_text || product.name} loading={index < 2 ? 'eager' : 'lazy'} decoding="async" /> : <span className="product-tile-placeholder">P/G</span>}
              {sold && <span className="tile-sold-stamp">SOLD</span>}
            </span>
            <span className="product-tile-caption"><span>{product.name}</span>{!sold && <span className="tile-detail-link">VIEW DETAILS <ArrowRight size={14} /></span>}</span>
          </button>
        </article>;
      })}
    </div>

    {detailProduct && <div className="product-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDetailProduct(null); }}>
      <section className="product-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="product-detail-title">
        <button className="product-detail-close" type="button" aria-label="Close details" onClick={() => setDetailProduct(null)}><X size={20} /></button>
        <div className="detail-photo-area">
          {selectedImage ? <img className="detail-main-photo" src={selectedImage.image_url} alt={selectedImage.alt_text || detailProduct.name} /> : <div className="product-tile-placeholder">P/G</div>}
          {detailProduct.product_images.length > 1 && <>
            <button className="detail-photo-nav previous" type="button" aria-label="Previous photo" onClick={() => setImageIndex((imageIndex - 1 + detailProduct.product_images.length) % detailProduct.product_images.length)}><ArrowLeft size={18} /></button>
            <button className="detail-photo-nav next" type="button" aria-label="Next photo" onClick={() => setImageIndex((imageIndex + 1) % detailProduct.product_images.length)}><ArrowRight size={18} /></button>
            <div className="detail-photo-count">{imageIndex + 1} / {detailProduct.product_images.length}</div>
          </>}
        </div>
        <div className="product-detail-copy">
          <div className="eyebrow"><span className="eyebrow-line" />{detailProduct.category_name || 'PRELOVED FIND'} · {detailProduct.condition.replace('_', ' ').toUpperCase()}</div>
          <h2 id="product-detail-title">{detailProduct.name}</h2>
          <strong className="detail-price">{formatPrice(detailProduct.price)}</strong>
          <dl className="detail-specs"><div><dt>SIZE</dt><dd>{detailProduct.size || 'One size'}</dd></div><div><dt>CONDITION</dt><dd>{detailProduct.condition.replace('_', ' ')}</dd></div><div><dt>STATUS</dt><dd>Available</dd></div></dl>
          {detailProduct.description && <p className="detail-description">{detailProduct.description}</p>}
          {detailOrder ? <a className="button button-dark detail-order" href={detailOrder} target="_blank" rel="noreferrer">ASK ON WHATSAPP <ArrowRight size={16} /></a> : <p className="detail-contact-note">The shop's WhatsApp number hasn't been set yet.</p>}
        </div>
      </section>
    </div>}
  </>;
}
