import React, { useMemo } from 'react'
import type { Product } from '../../types'
import { productImageUrl } from '../../lib/supabase'

type Props = {
  products: Product[]
  loading: boolean
  error: string
  onOpen: (product: Product) => void
}

function getOffer(product: Product) {
  const available = product.variants.filter(variant => variant.in_stock)
  if (!available.length || !product.compare_at_price || product.compare_at_price <= 0) return null
  const salePrice = Math.min(...available.map(variant => Number(variant.price_override ?? product.base_price)))
  const originalPrice = Number(product.compare_at_price)
  if (!Number.isFinite(salePrice) || !Number.isFinite(originalPrice) || salePrice <= 0 || originalPrice <= salePrice) return null
  return { salePrice, originalPrice, discount: Math.round((1 - salePrice / originalPrice) * 100), availableCount: available.length }
}

function money(value: number) {
  return new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 }).format(value) + ' ج.م'
}

export default function DwlyProposedHero({ products, loading, error, onOpen }: Props) {
  const offers = useMemo(() => products
    .filter(product => !product.id.startsWith('demo-'))
    .map(product => ({ product, offer: getOffer(product) }))
    .filter((item): item is { product: Product; offer: NonNullable<ReturnType<typeof getOffer>> } => Boolean(item.offer))
    .sort((a, b) => b.offer.discount - a.offer.discount), [products])

  const move = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - .5
    const y = (event.clientY - rect.top) / rect.height - .5
    event.currentTarget.querySelectorAll<HTMLElement>('[data-depth]').forEach(element => {
      const depth = Number(element.dataset.depth || 1)
      element.style.setProperty('--px', (x * -24 * depth) + 'px')
      element.style.setProperty('--py', (y * -20 * depth) + 'px')
    })
  }
  const reset = (event: React.PointerEvent<HTMLElement>) => event.currentTarget.querySelectorAll<HTMLElement>('[data-depth]').forEach(element => {
    element.style.setProperty('--px', '0px')
    element.style.setProperty('--py', '0px')
  })

  return <section className="dwly-proposed-hero dwly-live-offers-hero" onPointerMove={move} onPointerLeave={reset} aria-labelledby="dwly-proposed-title">
    {offers.length > 0 && <div className="dwly-proposed-field" aria-label="عروض منتجات المتجر الحقيقية">
      {offers.map(({ product, offer }, index) => {
        const image = product.images[0]
        const availableVariants = product.variants.filter(variant => variant.in_stock)
        return <article className="dwly-proposed-card dwly-live-offer-card" data-depth={String((index % 4 + 1) * .35)} key={product.id}>
          <button className="dwly-proposed-hit" onClick={() => onOpen(product)} aria-label={'عرض تفاصيل ' + product.name_ar}>
            <div className="dwly-proposed-photo">
              {image ? <img src={productImageUrl(image.path) || ''} alt={image.alt_ar || product.name_ar} loading={index < 8 ? 'eager' : 'lazy'} decoding="async" onError={event => { event.currentTarget.style.display = 'none' }} /> : <div className="image-placeholder"><span>DWLY</span></div>}
            </div>
            <div className="dwly-proposed-meta">
              <span>{String(index + 1).padStart(2, '0')} / {product.category?.name_en || product.category?.name_ar || 'DWLY OFFER'}</span>
              <b>{product.name_ar}</b>
              <small>{product.name_en || product.slug}</small>
              <strong>{money(offer.salePrice)}</strong>
              <del>{money(offer.originalPrice)}</del>
              <em className="dwly-live-discount">خصم {offer.discount}%</em>
            </div>
            <div className="dwly-proposed-details">
              <p>{product.description_ar || product.description_en || 'تفاصيل المنتج من كتالوج DWLY.'}</p>
              <span>{availableVariants.length} اختيار متاح حاليًا</span>
              <span>اضغط لاختيار المقاس واللون وإضافة المنتج للسلة</span>
            </div>
          </button>
        </article>
      })}
    </div>}
    <div className={'dwly-central-stage' + (offers.length === 0 ? ' dwly-no-live-offers' : '')}>
      <span className="dwly-stage-kicker">DWLY EGY / LIVE STORE OFFERS</span>
      <h1 id="dwly-proposed-title">FORM<br/><em>IN MOTION.</em></h1>
      <p>عروض حقيقية من كتالوج DWLY — السعر والتوافر حسب بيانات المنتج المنشورة.</p>
      {loading ? <b className="dwly-offer-state">جاري تحميل العروض من المتجر...</b>
        : error ? <b className="dwly-offer-state dwly-offer-error">{error}</b>
        : offers.length === 0 ? <b className="dwly-offer-state">لا توجد حاليًا منتجات منشورة بعروض مؤكدة ومتاحة. تابعنا لاكتشاف العروض عند توفرها.</b>
        : <div className="dwly-stage-rule"><i/> {offers.length} LIVE OFFERS <i/></div>}
      <span className="dwly-stage-index">REAL CATALOG / VERIFIED PRICES & AVAILABILITY</span>
    </div>
    <div className="dwly-hero-footnote"><span>DWLY / ORIGINAL 3D BRAND UNIVERSE</span><span>SELECT AN OFFER TO EXPLORE</span></div>
  </section>
}
