import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowUpLeft, Check, ChevronDown, LoaderCircle, LogIn,
  Menu, Minus, Plus, Search, ShoppingBag, SlidersHorizontal, UserRound, X,
} from 'lucide-react'
import { isSupabaseConfigured, productImageUrl, supabase } from './lib/supabase'
import type { CartLine, Product, ProductVariant } from './types'
import type { Session } from '@supabase/supabase-js'
import AdminDashboard from './AdminDashboard'

const CART_KEY = 'dwly_egy_guest_cart_v1'
type Page = 'home' | 'men' | 'women' | 'shoes' | 'account' | 'admin'
type GuestLine = { variantId: string; quantity: number }

function money(value: number, lang: 'ar' | 'en' = 'ar') {
  const locale = lang === 'ar' ? 'ar-EG' : 'en-EG'
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value) + (lang === 'ar' ? ' ج.م' : ' EGP')
}

function readGuestCart(): GuestLine[] {
  try {
    const value = JSON.parse(localStorage.getItem(CART_KEY) || '[]') as GuestLine[]
    return Array.isArray(value) ? value.filter(x => x && typeof x.variantId === 'string' && Number.isInteger(x.quantity) && x.quantity > 0 && x.quantity <= 20) : []
  } catch { return [] }
}

export default function App() {
  const [page, setPage] = useState<Page>('home')
  const [lang, setLang] = useState<'ar' | 'en'>('ar')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('newest')
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [cartLines, setCartLines] = useState<CartLine[]>([])
  const [guestLines, setGuestLines] = useState<GuestLine[]>(readGuestCart)
  const [notice, setNotice] = useState('')
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [socialAuthBusy, setSocialAuthBusy] = useState<'google' | 'facebook' | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [orderConfirmation, setOrderConfirmation] = useState<{ order_number: string; total: number } | null>(null)

  const loadProducts = useCallback(async () => {
    if (!supabase) { setProducts([]); setLoadError(''); setLoading(false); return }
    setLoading(true); setLoadError('')
    const { data, error } = await supabase.from('products').select(`
      id,slug,name_ar,name_en,description_ar,description_en,gender,base_price,compare_at_price,discount_percent,is_featured,created_at,
      category:categories(slug,name_ar,name_en),
      variants:product_variants!inner(id,sku,price_override,is_active,size:sizes(id,label),color:colors(id,name_ar,name_en,hex)),
      images:product_images(id,path,alt_ar,is_primary,sort_order)
    `).eq('status', 'active').eq('is_demo', false).eq('variants.is_active', true)
      .order('created_at', { ascending: false })
    if (error) { setLoadError('مش قادرين نحمّل المنتجات دلوقتي. جرّب تاني كمان شوية.'); setProducts([]) }
    else {
      const normalized = (data || []).map((raw: any) => ({
        ...raw,
        category: Array.isArray(raw.category) ? raw.category[0] ?? null : raw.category,
        variants: (raw.variants || []).map((v: any) => ({
          ...v,
          size: Array.isArray(v.size) ? v.size[0] ?? null : v.size,
          color: Array.isArray(v.color) ? v.color[0] ?? null : v.color,
        })),
        images: (raw.images || []).sort((a: any, b: any) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
      })) as Product[]
      const productIds = normalized.map(product => product.id)
      if (productIds.length) {
        // variant_stock is the boolean-only, RLS-enforced projection from migration 0011.
        // It exposes in_stock only, never inventory.quantity. Fail closed on read errors.
        const { data: stockRows, error: stockError } = await supabase.from('variant_stock')
          .select('variant_id,product_id,in_stock').in('product_id', productIds)
        if (stockError) {
          setLoadError('مش قادرين نتأكد من المقاسات المتاحة دلوقتي. جرّب تاني بعد شوية.')
          setProducts([]); setLoading(false); return
        }
        const stockByVariant = new Map((stockRows || []).map((row: { variant_id: string; in_stock: boolean }) => [row.variant_id, row.in_stock]))
        for (const product of normalized) for (const variant of product.variants) {
          // Missing inventory rows fail closed: a variant is never shown as available by default.
          variant.in_stock = stockByVariant.get(variant.id) === true
        }
      }
      setProducts(normalized)
    }
    setLoading(false)
  }, [])

  const refreshRemoteCart = useCallback(async (uid: string, catalog = products, silent = false) => {
    if (!supabase) return
    const { data: cart, error: cartError } = await supabase.from('carts').select('id').eq('user_id', uid).maybeSingle()
    if (cartError) { if (!silent) setNotice('مش قادرين نفتح سلتك المحفوظة. حدّث الصفحة وجرب تاني.'); return }
    if (!cart) { setCartLines([]); return }
    const { data, error } = await supabase.from('cart_items').select('variant_id,quantity').eq('cart_id', cart.id)
    if (error) { if (!silent) setNotice('مش قادرين نعرض السلة المحفوظة دلوقتي.'); return }
    const lines: CartLine[] = []
    for (const row of data || []) {
      for (const product of catalog) {
        const variant = product.variants.find(v => v.id === row.variant_id)
        if (variant) { lines.push({ variantId: variant.id, quantity: row.quantity, product, variant }); break }
      }
    }
    setCartLines(lines)
  }, [products])

  useEffect(() => { void loadProducts() }, [loadProducts])

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return }
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session); setAuthReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next); setSocialAuthBusy(null)
    })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (!session?.user || products.length === 0) return
    let active = true
    const sync = async () => {
      if (!supabase) return
      const pending = readGuestCart()
      let allSynced = true
      for (const line of pending) {
        const { error } = await supabase.rpc('cart_set_item', { p_variant_id: line.variantId, p_quantity: line.quantity })
        if (error) { allSynced = false; setNotice('دخلت حسابك، بس فيه منتجات من سلة الزائر متزامنتش. متقلقش، لسه محفوظة على الجهاز ده.'); break }
      }
      if (pending.length && allSynced) { localStorage.removeItem(CART_KEY); setGuestLines([]) }
      if (active) await refreshRemoteCart(session.user.id, products)
    }
    void sync()
    return () => { active = false }
  }, [session?.user.id, products, refreshRemoteCart])

  useEffect(() => {
    if (!session) localStorage.setItem(CART_KEY, JSON.stringify(guestLines))
  }, [guestLines, session])

  const filteredProducts = useMemo(() => {
    let list = [...products]
    if (page === 'men') list = list.filter(p => p.gender === 'men' || p.gender === 'unisex')
    if (page === 'women') list = list.filter(p => p.gender === 'women' || p.gender === 'unisex')
    if (page === 'shoes') list = list.filter(p => p.category?.slug === 'shoes' || /shoe|sneaker|حذاء|أحذية/i.test(`${p.category?.name_ar || ''} ${p.category?.name_en || ''}`))
    const term = query.trim().toLocaleLowerCase('ar')
    if (term) list = list.filter(p => `${p.name_ar} ${p.name_en || ''} ${p.category?.name_ar || ''}`.toLocaleLowerCase('ar').includes(term))
    if (sort === 'price-asc') list.sort((a, b) => a.base_price - b.base_price)
    if (sort === 'price-desc') list.sort((a, b) => b.base_price - a.base_price)
    if (sort === 'featured') list.sort((a, b) => Number(b.is_featured) - Number(a.is_featured))
    return list
  }, [products, page, query, sort])

  const count = session ? cartLines.reduce((n, x) => n + x.quantity, 0) : guestLines.reduce((n, x) => n + x.quantity, 0)
  const subtotal = session ? cartLines.reduce((n, x) => n + Number(x.variant.price_override ?? x.product.base_price) * x.quantity, 0)
    : guestLines.reduce((n, x) => {
      const p = products.find(product => product.variants.some(v => v.id === x.variantId))
      const v = p?.variants.find(v => v.id === x.variantId)
      return n + (p && v ? Number(v.price_override ?? p.base_price) * x.quantity : 0)
    }, 0)

  const openProduct = useCallback((product: Product) => {
    setSelectedProduct(product)
    setSelectedVariant(product.variants[0] ?? null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  const setNav = (next: Page) => { setMobileNavOpen(false); setPage(next); setSelectedProduct(null); setQuery(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  const addToCart = async (variant: ProductVariant) => {
    // Adding an item is intentionally silent: no toast and no automatic cart popup.
    setNotice('')
    if (session && supabase) {
      const current = cartLines.find(x => x.variantId === variant.id)?.quantity || 0
      const { error } = await supabase.rpc('cart_set_item', { p_variant_id: variant.id, p_quantity: current + 1 })
      if (error) return
      await refreshRemoteCart(session.user.id, products, true)
    } else {
      setGuestLines(old => {
        const found = old.find(x => x.variantId === variant.id)
        return found ? old.map(x => x.variantId === variant.id ? { ...x, quantity: Math.min(20, x.quantity + 1) } : x)
          : [...old, { variantId: variant.id, quantity: 1 }]
      })
    }
  }

  const updateQuantity = async (line: CartLine, quantity: number) => {
    if (session && supabase) {
      const { error } = await supabase.rpc('cart_set_item', { p_variant_id: line.variantId, p_quantity: quantity })
      if (error) { setNotice('مش قادرين نحدّث الكمية. اتأكد إن المنتج لسه متاح.'); return }
      await refreshRemoteCart(session.user.id)
    } else {
      setGuestLines(old => quantity <= 0 ? old.filter(x => x.variantId !== line.variantId)
        : old.map(x => x.variantId === line.variantId ? { ...x, quantity } : x))
    }
  }

  const submitAuth = async (event: React.FormEvent) => {
    event.preventDefault(); setAuthError('')
    if (!supabase) return
    setAuthBusy(true)
    const result = authMode === 'signin'
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: fullName.trim(), phone: phone.trim() } } })
    if (result.error) setAuthError(lang === 'ar' ? 'الإيميل أو كلمة السر مش صح، أو فيه مشكلة في الحساب. راجع بياناتك وجرب تاني.' : 'We could not sign you in. Check your email and password, then try again.')
    else if (authMode === 'signup' && !result.data.session) setAuthError(lang === 'ar' ? 'حسابك اتعمل! افتح رسالة تأكيد الإيميل، وبعدها سجّل دخولك.' : 'Your account is ready. Verify your email, then sign in.')
    else { setPage('home'); setNotice(lang === 'ar' ? (authMode === 'signup' ? 'حسابك اتعمل بنجاح.' : 'نورتنا تاني!') : (authMode === 'signup' ? 'Your account has been created.' : 'Welcome back!')) }
    setAuthBusy(false)
  }

  const startSocialAuth = async (provider: 'google' | 'facebook') => {
    if (!supabase) { setAuthError(lang === 'ar' ? 'تسجيل الدخول مش متاح دلوقتي. جرّب بعد شوية.' : 'Sign-in is unavailable right now. Please try again later.'); return }
    setSocialAuthBusy(provider); setAuthError('')
    const { error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin } })
    if (error) { setAuthError(lang === 'ar' ? 'محصلش تسجيل دخول. اتأكد إن إعدادات الحساب متفعّلة وجرب تاني.' : 'Sign-in could not start. Check the provider setup and try again.'); setSocialAuthBusy(null) }
  }
  const signOut = async () => { if (supabase) await supabase.auth.signOut(); setCartLines([]); setPage('home') }
  const startCheckout = () => {
    if (!session) { setCartOpen(false); setPage('account'); setNotice('سجّل دخولك الأول عشان تكمل الطلب ويتحفظ في حسابك.'); return }
    if (!cartLines.length) { setNotice('السلة فاضية. ضيف منتجات الأول عشان تكمل الطلب.'); return }
    setCartOpen(false); setCheckoutOpen(true)
  }
  const checkoutSucceeded = async (order: { order_number: string; total: number }) => {
    setCheckoutOpen(false); setOrderConfirmation(order); setCartLines([]); setGuestLines([]);
    if (session?.user) await refreshRemoteCart(session.user.id);
    await loadProducts();
  }
  const title = lang === 'en' ? (page === 'men' ? 'MEN' : page === 'women' ? 'WOMEN' : page === 'shoes' ? 'FOOTWEAR' : 'FIND YOUR UNIFORM') : (page === 'men' ? 'رجالي' : page === 'women' ? 'حريمي' : page === 'shoes' ? 'الأحذية' : 'اختار ستايلك')
  const menCampaign = products.find(p => (p.gender === 'men' || p.gender === 'unisex') && p.images[0]?.path)
  const womenCampaign = products.find(p => p.gender === 'women' && p.images[0]?.path)
  const campaignImage = (product: Product | undefined) => product?.images[0] ? productImageUrl(product.images[0].path) : null

  return <div className="app-shell street-wall" dir={lang === "ar" ? "rtl" : "ltr"} data-language={lang}>
    <div className="topline">{lang === "ar" ? "توصيل القاهرة 60 جنيه · الجيزة 75 جنيه · والدفع عند الاستلام" : "CAIRO DELIVERY EGP 60 · GIZA EGP 75 · CASH ON DELIVERY"}</div>
    <header className="site-header">
      <button className="icon-btn mobile-menu" aria-label="القائمة" onClick={() => setMobileNavOpen(value => !value) }><Menu size={21}/></button>
      <button className="wordmark" onClick={() => setNav('home')} aria-label={lang === 'ar' ? 'DWLY EGY الرئيسية' : 'DWLY EGY home'}><span dir="ltr">dwly<span className="brand-dot">.</span>eg</span></button>
      <nav className="main-nav" aria-label="الأقسام">
        <button className={page === 'men' ? 'active' : ''} onClick={() => setNav('men')}>{lang === 'ar' ? 'رجالي' : 'MEN'}</button>
        <button className={page === 'women' ? 'active' : ''} onClick={() => setNav('women')}>{lang === 'ar' ? 'حريمي' : 'WOMEN'}</button>
        <button className={page === 'shoes' ? 'active' : ''} onClick={() => setNav('shoes')}>{lang === 'ar' ? 'أحذية' : 'FOOTWEAR'}</button>
      </nav>
      {mobileNavOpen && <nav className="mobile-nav-panel" aria-label={lang === 'ar' ? 'أقسام المتجر' : 'Store sections'}><button onClick={() => setNav('men')}>{lang === 'ar' ? 'رجالي' : 'MEN'}</button><button onClick={() => setNav('women')}>{lang === 'ar' ? 'حريمي' : 'WOMEN'}</button><button onClick={() => setNav('shoes')}>{lang === 'ar' ? 'أحذية' : 'FOOTWEAR'}</button><button onClick={() => setNav('account')}>{lang === 'ar' ? 'حسابي' : 'ACCOUNT'}</button></nav>}
      <div className="header-actions">
        <a className="header-social-link" href="https://www.instagram.com/dwly.eg/" target="_blank" rel="noreferrer" aria-label="Instagram DWLY EGY"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8"/><circle cx="17.6" cy="6.5" r="1.1" fill="currentColor"/></svg></a>
        <a className="header-social-link" href="https://wa.me/201288845529" target="_blank" rel="noreferrer" aria-label="WhatsApp DWLY EGY"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 3.5A11.8 11.8 0 0 0 2 17.7L.5 23.5l5.9-1.5A11.8 11.8 0 0 0 20.5 3.5ZM12 21a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.5.9.9-3.4-.2-.4A9.8 9.8 0 1 1 12 21Zm5.4-7.3c-.3-.2-1.7-.9-2-.9s-.5-.2-.7.2-.8.9-1 1.1-.4.2-.7.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6l-.9-2.1c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.6.1-.9.4s-1.2 1.2-1.2 2.8 1.2 3.2 1.4 3.4a11 11 0 0 0 4.2 3.7c.6.3 1.1.5 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.1-1.4s-.3-.2-.6-.4Z"/></svg></a>
        <button className="icon-btn account-action" aria-label={lang === 'ar' ? 'حسابي' : 'Account'} onClick={() => setNav('account')}><UserRound size={20}/></button>
        {session && <button className="admin-entry" onClick={() => setNav('admin')}>{lang === 'ar' ? 'الإدارة' : 'ADMIN'}</button>}
        <button className="language-toggle" onClick={() => setLang(value => value === 'ar' ? 'en' : 'ar')}>{lang === 'ar' ? 'EN' : 'عربي'}</button><button className="cart-action" onClick={() => setCartOpen(true)}><ShoppingBag size={18}/><span>{lang === 'ar' ? 'السلة' : 'BAG'}</span><b>{count}</b></button>
      </div>
    </header>

    {!isSupabaseConfigured && <div className="config-alert">{lang === 'ar' ? 'المتجر مش متصل بقاعدة البيانات دلوقتي، فمش هنقدر نعرض المنتجات.' : 'The store is not connected to its database, so products cannot be loaded right now.'}</div>}

    {selectedProduct ? <ProductDetail product={selectedProduct} selected={selectedVariant} onSelect={setSelectedVariant} onBack={() => setSelectedProduct(null)} onAdd={() => selectedVariant && void addToCart(selectedVariant)} lang={lang} /> : page === 'admin' ? <AdminDashboard session={session} onExit={() => setNav(session ? 'account' : 'home')} /> : page === 'account' ? <AccountPage lang={lang} onSocialAuth={startSocialAuth} socialAuthBusy={socialAuthBusy} session={session} authReady={authReady} authMode={authMode} setAuthMode={setAuthMode} email={email} setEmail={setEmail} password={password} setPassword={setPassword} fullName={fullName} setFullName={setFullName} phone={phone} setPhone={setPhone} busy={authBusy} error={authError} onSubmit={submitAuth} onSignOut={signOut} /> : <>
      {page === 'home' && <><section className="sw-hero">
<div className="sw-hero-top"><span>{lang === 'ar' ? 'اختيارات ليها شخصية' : 'A DIFFERENT POINT OF VIEW'}</span><span>{lang === 'ar' ? 'القاهرة / الجيزة — من 2026' : 'CAIRO / GIZA — EST. 2026'}</span></div>
<div className="sw-hero-grid"><div className="sw-hero-copy">
<span className="sw-kicker"><i/> {lang === "ar" ? "وصل جديد · اختيارات مختلفة" : "NEW ARRIVALS · NEW PERSPECTIVE"}</span>
<h1>{lang === "ar" ? <>مش نسخة<br/><em>من حد.</em><br/>دي حكايتك.</> : <>NO COPY.<br/><em>JUST</em><br/>CHARACTER.</>}</h1>
<p>{lang === "ar" ? "اختيارات جريئة، وتفاصيل معمولة عشان تفضل فاكرها." : "Distinct pieces. Unexpected details. Nothing ordinary."}</p>
<button className="sw-cta" onClick={() => document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" })}>{lang === "ar" ? "شوف الجديد" : "SHOP THE DROP"} <ArrowLeft size={17}/></button>
<div className="sw-hero-foot"><span>01 — 03</span><span>{lang === 'ar' ? 'على ذوقك. بطريقتك.' : 'MADE TO FEEL LIKE YOU'}</span></div></div>
<div className="sw-hero-visual">{campaignImage(menCampaign) ? <img className="sw-hero-photo" src={campaignImage(menCampaign) || ""} alt={menCampaign?.name_ar || "DWLY menswear campaign"} fetchPriority="high"/> : <div className="sw-photo-empty"><span>DWLY<br/>CAMPAIGN</span></div>}
<div className="sw-photo-shade"/><div className="dwly-signature" aria-hidden="true"><div className="signature-frame"/><svg className="signature-sculpture" viewBox="0 0 520 520" role="presentation"><defs><linearGradient id="fold-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#77766f"/><stop offset=".24" stopColor="#f4f0e8"/><stop offset=".49" stopColor="#242329"/><stop offset=".72" stopColor="#101014"/><stop offset="1" stopColor="#55545a"/></linearGradient><linearGradient id="fold-orange" x1="0" y1="0" x2=".9" y2="1"><stop offset="0" stopColor="#ff8a62"/><stop offset=".4" stopColor="#ff5738"/><stop offset="1" stopColor="#b82d19"/></linearGradient><linearGradient id="fold-shadow" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#101014"/><stop offset=".5" stopColor="#3b3940"/><stop offset="1" stopColor="#101014"/></linearGradient></defs><path className="signature-backplane" d="M112 66h260v330H112z"/><path className="signature-ribbon-shadow" d="M101 114 300 65 420 157 264 254 398 347 235 448 98 362 247 271 102 190z"/><path className="signature-ribbon" d="M92 111 294 58 416 150 258 247 391 340 229 441 92 355 241 264 92 183z" fill="url(#fold-metal)"/><path className="signature-orange-fold" d="M92 111 294 58 416 150 258 247 391 340 229 441 92 355 241 264 92 183 241 264 258 247 416 150 294 58 241 111 92 183z" fill="url(#fold-orange)"/><path className="signature-inner-plane" d="M241 264 258 247 391 340 229 441 92 355 241 264 180 322 229 355 316 300z" fill="url(#fold-shadow)"/><path className="signature-edge" d="M92 111 294 58 416 150 258 247 391 340 229 441 92 355 241 264 92 183" fill="none"/><path className="signature-precision" d="M128 102 294 58 416 150M258 247 391 340M241 264 229 441" fill="none"/></svg><span className="signature-caption">DWLY / FOLD STRUCTURE — 01</span><i className="signature-mechanic"/></div><div className="sw-sticker sw-sticker-top">DWLY<br/>EGY<span>✳</span></div>
<div className="sw-photo-label"><span>DWLY EGY / 001</span><b>{lang === "ar" ? "البس على طريقتك." : "WEAR IT YOUR WAY."}</b></div>
<svg className="sw-scribble" viewBox="0 0 180 90" aria-hidden="true"><path d="M8 68 C42 2 82 6 90 42 S140 90 172 15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/><path d="M150 13 L174 12 L169 36" fill="none" stroke="currentColor" strokeWidth="3"/></svg></div></div>
<div className="sw-marquee"><div>{Array.from({length:4},(_,i)=><span key={i}>{lang === 'ar' ? 'اختياراتك بتقول كتير' : 'DETAILS MAKE THE DIFFERENCE'} <b>✳</b> DWLY EGY <b>✳</b> {lang === 'ar' ? 'خليك على طبيعتك' : 'MAKE IT YOURS'} <b>✳</b></span>)}</div></div>
</section>
<section className="sw-campaigns">
<a className="sw-campaign sw-men" href="#catalog" onClick={() => setPage("men")}>{campaignImage(menCampaign) && <img src={campaignImage(menCampaign) || ""} alt={menCampaign?.name_ar || "Menswear collection"} loading="lazy"/>}<span className="sw-campaign-index">CAMPAIGN / 01</span><strong>{lang === "ar" ? "رجالي" : "MEN’S EDIT"}</strong><i>{lang === "ar" ? "شوف المجموعة ↗" : "EXPLORE THE EDIT ↗"}</i></a>
<a className="sw-campaign sw-women" href="#catalog" onClick={() => setPage("women")}>{campaignImage(womenCampaign) && <img src={campaignImage(womenCampaign) || ""} alt={womenCampaign?.name_ar || "Womenswear collection"} loading="lazy"/>}<span className="sw-campaign-index">CAMPAIGN / 02</span><strong>{lang === "ar" ? "حريمي" : "WOMEN’S EDIT"}</strong><i>{lang === "ar" ? "شوفي المجموعة ↗" : "EXPLORE THE EDIT ↗"}</i></a>
</section>
<section className="dwly-drop-intro" aria-label={lang === 'ar' ? 'وصل جديد' : 'New arrivals'}>
  <div className="drop-intro-top"><span>DWLY / DROP 001</span><span>{lang === 'ar' ? 'اختيارات وصلت دلوقتي' : 'JUST LANDED — NO REPEATS'}</span></div>
  <div className="drop-intro-title"><h2>{lang === 'ar' ? <>الجديد<br/><i>له حضوره.</i></> : <>NEW IN.<br/><i>NO INTRO NEEDED.</i></>}</h2><span className="drop-index">01—03<br/>DWLY EGY</span></div>
  <div className="drop-intro-products">{products.filter(p=>p.images[0]?.path).slice(0,3).map(product=><ProductCard key={'drop-'+product.id} product={product} onOpen={openProduct} lang={lang}/>)}</div>
  <div className="drop-intro-bottom"><span>{lang === 'ar' ? 'الكمية والتفاصيل حسب المتاح في المتجر' : 'REAL STOCK. REAL DETAILS.'}</span><span>SCROLL TO EXPLORE ↓</span></div>
</section>
<section className="sw-editorial"><span className="sw-editorial-mark">DWLY<br/>— EGY</span><p>{lang === "ar" ? "كل قطعة ليها سبب. اختار اللي يضيف لحضورك، مش اللي يغيّرك." : "EVERY PIECE HAS A POINT. CHOOSE WHAT ADDS TO YOU, NEVER WHAT CHANGES YOU."}</p><span className="sw-editorial-note">CULTURE / COMMUNITY / CLOTHING</span></section>
<section className="sw-social" aria-labelledby="sw-social-title">
  <div className="sw-social-top"><span className="eyebrow">{lang === 'ar' ? 'خليك دايمًا قريب مننا' : 'STAY IN THE LOOP'}</span><span>{lang === 'ar' ? 'DWLY EGY / مجتمعنا — 01' : 'DWLY EGY / SOCIAL CLUB — 01'}</span></div>
  <div className="sw-social-main"><div><span className="sw-social-kicker">{lang === 'ar' ? 'خليك في الصورة' : 'STAY IN THE KNOW'} <i>✳</i></span><h2 id="sw-social-title">{lang === 'ar' ? <>الجديد<br/><em>قريب.</em><br/>خليك معانا.</> : <>GOOD THINGS<br/><em>ARE CLOSE.</em><br/>STAY CONNECTED.</>}</h2></div><p>{lang === 'ar' ? 'تابعنا عشان تعرف الجديد أول ما ينزل، وتشوف اختياراتنا وعروضنا.' : 'Get first looks at new arrivals, selected edits and updates from DWLY.'}</p></div>
  <div className="sw-social-links">
    <a className="sw-social-card sw-instagram" href="https://www.instagram.com/dwly.eg/" target="_blank" rel="noreferrer"><span className="sw-social-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.7"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.7"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg></span><span><small>{lang === 'ar' ? 'تابعنا على' : 'FOLLOW US ON'}</small><strong>INSTAGRAM</strong><i>@dwly.eg ↗</i></span><b>01</b></a>
    <a className="sw-social-card sw-whatsapp" href="https://wa.me/201288845529" target="_blank" rel="noreferrer"><span className="sw-social-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 3.5A11.8 11.8 0 0 0 2 17.7L.5 23.5l5.9-1.5A11.8 11.8 0 0 0 20.5 3.5ZM12 21a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.5.9.9-3.4-.2-.4A9.8 9.8 0 1 1 12 21Zm5.4-7.3c-.3-.2-1.7-.9-2-.9s-.5-.2-.7.2-.8.9-1 1.1-.4.2-.7.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6l-.9-2.1c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.6.1-.9.4s-1.2 1.2-1.2 2.8 1.2 3.2 1.4 3.4a11 11 0 0 0 4.2 3.7c.6.3 1.1.5 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.1-1.4s-.3-.2-.6-.4Z"/></svg></span><span><small>{lang === 'ar' ? 'كلّمنا على طول' : 'CHAT WITH US'}</small><strong>WHATSAPP</strong><i>+20 128 884 5529 ↗</i></span><b>02</b></a>
  </div><div className="sw-social-foot"><span>CAIRO / GIZA</span><span>{lang === 'ar' ? 'تفاصيل تفرق' : 'DETAILS THAT MATTER'} <b>✳</b></span></div>
</section></>}
      <main id="catalog" className="catalog-section page-transition" key={page}>
        <div className="section-heading"><div><span className="eyebrow">{lang === 'ar' ? 'اختياراتنا ليك' : 'THE DWLY EDIT'}</span><h2>{lang === 'en' && page === 'home' ? 'NEW ARRIVALS' : title}</h2><p>{lang === 'ar' ? (page === 'home' ? 'أحدث القطع المتاحة عندنا.' : 'شوف القطع المتاحة في القسم ده.') : 'REAL PIECES. FRESH ENERGY.'}</p></div><span className="result-count">{filteredProducts.length.toString().padStart(2, '0')} {lang === 'ar' ? 'منتج' : 'PRODUCTS'}</span></div>
        <div className="catalog-tools"><label className="search-box"><Search size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder={lang === 'ar' ? 'بتدور على إيه؟' : 'SEARCH THE DROP...'} aria-label={lang === 'ar' ? 'دوّر على منتج' : 'Search products'}/><kbd>⌕</kbd></label><label className="sort-box"><SlidersHorizontal size={16}/><span>{lang === 'ar' ? 'رتّب حسب' : 'SORT BY'}</span><select value={sort} onChange={e => setSort(e.target.value)}><option value="newest">{lang === 'ar' ? 'وصل حديثًا' : 'Newest'}</option><option value="featured">{lang === 'ar' ? 'اختياراتنا' : 'Featured'}</option><option value="price-asc">{lang === 'ar' ? 'السعر من الأقل للأعلى' : 'Price: low to high'}</option><option value="price-desc">{lang === 'ar' ? 'السعر من الأعلى للأقل' : 'Price: high to low'}</option></select><ChevronDown size={14}/></label></div>
        {!isSupabaseConfigured ? <div className="state-panel error-state">{lang === 'ar' ? 'المتجر مش متصل بقاعدة البيانات دلوقتي، ومش هنعرّض منتجات غير حقيقية.' : 'The store is not connected to its database. No sample products or stock are being shown.'}</div> : loading ? <><div className="dwly-loading-label"><span className="dwly-mini-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M5 9 21 4 35 14 22 23 33 31 20 38 5 29 17 22 5 15z" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="bevel"/><path d="M5 9 21 4 35 14 22 23 33 31 20 38" fill="none" stroke="#FF5738" strokeWidth="3" strokeLinejoin="bevel"/></svg></span><span>{lang === 'ar' ? 'بنجهّزلك اختياراتك...' : 'CURATING YOUR VIEW...'}</span></div><div className="product-grid dwly-skeleton-grid" aria-label={lang === 'ar' ? 'جاري تحميل المنتجات' : 'Loading products'}>{Array.from({length:4},(_,i)=><div className="dwly-skeleton-card" key={i}><div className="dwly-skeleton-image"/><div className="dwly-skeleton-line"/><div className="dwly-skeleton-line short"/></div>)}</div></> : loadError ? <div className="state-panel error-state">{lang === 'ar' ? loadError : 'We could not load the products right now. Please try again.'}<button onClick={() => void loadProducts()}>{lang === 'ar' ? 'جرّب تاني' : 'TRY AGAIN'}</button></div> : filteredProducts.length === 0 ? <div className="empty-catalog dwly-empty"><div className="empty-mark">D<span>W</span>LY</div><span className="eyebrow">{lang === 'ar' ? 'لسه مفيش حاجة هنا' : 'NOTHING HERE YET'}</span><h3>{products.length === 0 ? (lang === 'ar' ? 'المكان لسه فاضي' : 'A LITTLE TOO QUIET.') : (lang === 'ar' ? 'ملقيناش اللي بتدور عليه' : 'NO MATCH THIS TIME.')}</h3><p>{products.length === 0 ? (lang === 'ar' ? 'أول ما قطع جديدة تنزل، هتلاقيها هنا.' : 'New arrivals will show up here as soon as they land.') : (lang === 'ar' ? 'جرّب كلمة تانية أو اختار قسم مختلف.' : 'Try another search or explore a different edit.')}</p>{query && <button className="text-btn" onClick={() => setQuery('')}>{lang === 'ar' ? 'امسح البحث' : 'CLEAR SEARCH'}</button>}</div> : <div className="product-grid">{filteredProducts.map(product => <ProductCard key={product.id} product={product} onOpen={openProduct} lang={lang} />)}</div>}
      </main>
    </>}

    <div className={`dwly-loading-screen ${loading ? 'is-visible' : 'is-hidden'}`} aria-hidden={!loading}><div className="dwly-loader-symbol"><svg viewBox="0 0 100 100"><path d="M17 12h29c25 0 40 15 40 38S71 88 46 88H17z"/><path d="M39 30v40h8c13 0 21-8 21-20S60 30 47 30z"/></svg><span className="loader-orbit orbit-one"/><span className="loader-orbit orbit-two"/></div><strong>DWLY<span>.</span>EGY</strong><small>{lang === 'ar' ? 'كل تفصيلة بتفرق' : 'EVERY DETAIL MATTERS'}</small></div>
    <footer className="site-footer"><div className="footer-brand"><button className="footer-wordmark" dir="ltr" onClick={() => setNav('home')} aria-label="DWLY EGY home">dwly<span>.</span>eg</button><p>{lang === 'ar' ? 'اختيارات بتعبّر عنك.' : 'DETAILS MAKE THE DIFFERENCE.'}</p><div className="footer-social-links"><a href="https://www.instagram.com/dwly.eg/" target="_blank" rel="noreferrer">INSTAGRAM ↗</a><a href="https://wa.me/201288845529" target="_blank" rel="noreferrer">WHATSAPP ↗</a></div></div><div className="footer-links"><button onClick={() => setNav('men')}>{lang === 'ar' ? 'رجالي' : 'MEN'}</button><button onClick={() => setNav('women')}>{lang === 'ar' ? 'حريمي' : 'WOMEN'}</button><button onClick={() => setNav('shoes')}>{lang === 'ar' ? 'أحذية' : 'FOOTWEAR'}</button><button onClick={() => setNav('account')}>{lang === 'ar' ? 'حسابي' : 'ACCOUNT'}</button></div><small>© 2026 DWLY EGY. {lang === 'ar' ? 'كل الحقوق محفوظة.' : 'ALL RIGHTS RESERVED.'}</small><small className="developer-credit" dir="ltr">Developed by BOKA MOHAMED FADLE</small></footer>
    <a className="sw-whatsapp-float" href="https://wa.me/201288845529" target="_blank" rel="noreferrer" aria-label={lang === 'ar' ? 'كلّمنا على واتساب' : 'Chat with DWLY EGY on WhatsApp'}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.5 3.5A11.8 11.8 0 0 0 2 17.7L.5 23.5l5.9-1.5A11.8 11.8 0 0 0 20.5 3.5ZM12 21a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.5.9.9-3.4-.2-.4A9.8 9.8 0 1 1 12 21Zm5.4-7.3c-.3-.2-1.7-.9-2-.9s-.5-.2-.7.2-.8.9-1 1.1-.4.2-.7.1a8 8 0 0 1-2.4-1.5 9 9 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.7l.5-.6c.2-.2.2-.4.3-.6.1-.2 0-.4 0-.6l-.9-2.1c-.2-.5-.5-.4-.7-.4h-.6c-.2 0-.6.1-.9.4s-1.2 1.2-1.2 2.8 1.2 3.2 1.4 3.4a11 11 0 0 0 4.2 3.7c.6.3 1.1.5 1.5.6.6.2 1.2.2 1.6.1.5-.1 1.7-.7 1.9-1.4.2-.7.2-1.3.1-1.4s-.3-.2-.6-.4Z"/></svg><span>{lang === 'ar' ? 'كلّمنا' : 'CHAT WITH US'}</span></a>

    {cartOpen && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setCartOpen(false) }}><aside className="cart-drawer"><div className="drawer-head"><div><span className="eyebrow">{lang === 'ar' ? 'سلتك' : 'YOUR BAG'}</span><h2>{lang === 'ar' ? 'سلة المشتريات' : 'Shopping bag'} <small>({count})</small></h2></div><button className="icon-btn" onClick={() => setCartOpen(false)} aria-label="إغلاق"><X/></button></div>
      {(session ? cartLines : guestLines.map(line => { const p = products.find(x => x.variants.some(v => v.id === line.variantId)); const v = p?.variants.find(x => x.id === line.variantId); return p && v ? { ...line, product: p, variant: v } : null }).filter(Boolean) as CartLine[]).length === 0 ? <div className="drawer-empty"><ShoppingBag size={35}/><p>{lang === 'ar' ? 'السلة لسه فاضية' : 'Your bag is empty'}</p><button className="primary-btn" onClick={() => setCartOpen(false)}>{lang === 'ar' ? 'كمّل تسوق' : 'Continue shopping'}</button></div> : <>
      <div className="cart-lines">{(session ? cartLines : guestLines.map(line => { const p = products.find(x => x.variants.some(v => v.id === line.variantId)); const v = p?.variants.find(x => x.id === line.variantId); return p && v ? { ...line, product: p, variant: v } : null }).filter(Boolean) as CartLine[]).map(line => <div className="cart-line" key={line.variantId}><div className="cart-thumb">{line.product.images[0] && <img src={productImageUrl(line.product.images[0].path) || ''} alt="" loading="lazy" decoding="async" width={78} height={95} onError={e => { e.currentTarget.style.display = 'none' }}/>}</div><div className="cart-line-info"><b>{lang === 'en' ? (line.product.name_en || line.product.name_ar) : line.product.name_ar}</b><small>{line.variant.size?.label || (lang === 'ar' ? 'مقاس واحد' : 'One size')} · {lang === 'en' ? (line.variant.color?.name_en || 'Color') : (line.variant.color?.name_ar || 'اللون')}</small><strong>{money(Number(line.variant.price_override ?? line.product.base_price), lang)}</strong><div className="quantity-control"><button onClick={() => void updateQuantity(line, line.quantity - 1)} aria-label="قلّل الكمية"><Minus size={13}/></button><span>{line.quantity}</span><button onClick={() => void updateQuantity(line, Math.min(20, line.quantity + 1))} aria-label="زوّد الكمية"><Plus size={13}/></button></div></div><button className="remove-line" onClick={() => void updateQuantity(line, 0)} aria-label="احذف المنتج من السلة"><X size={16}/></button></div>)}</div>
      <div className="drawer-summary"><div><span>مجموع المنتجات</span><b>{money(subtotal, lang)}</b></div><p>التوصيل والخصومات يتم حسابهم في خطوة إتمام الطلب.</p><button className="primary-btn full-btn" onClick={startCheckout}>{lang === 'ar' ? 'كمّل الطلب' : 'Checkout'}</button></div></>}
    </aside></div>}
    {checkoutOpen && session && <CheckoutPanel session={session} onClose={() => setCheckoutOpen(false)} onSuccess={checkoutSucceeded} lang={lang} />}
    {orderConfirmation && <div className="overlay"><section className="checkout-panel order-success"><div className="success-mark"><Check size={30}/></div><span className="eyebrow">{lang === 'ar' ? 'الطلب اتأكد' : 'ORDER CONFIRMED'}</span><h2>{lang === 'ar' ? 'طلبك اتسجل بنجاح' : 'Your order is confirmed'}</h2><p>{lang === 'ar' ? 'رقم الطلب' : 'Order number'}</p><strong className="order-number">{orderConfirmation.order_number}</strong><h3>{money(orderConfirmation.total, lang)}</h3><p>{lang === 'ar' ? 'هتدفع عند الاستلام، وتقدر تتابع طلبك من حسابك.' : 'Pay on delivery. You can track your order from your account.'}</p><button className="primary-btn full-btn" onClick={() => { setOrderConfirmation(null); setPage('account') }}>{lang === 'ar' ? 'تابع طلباتي' : 'Track my orders'}</button><button className="text-btn" onClick={() => setOrderConfirmation(null)}>{lang === 'ar' ? 'ارجع للمتجر' : 'Back to store'}</button></section></div>}
    {notice && <div className="toast" role="status"><Check size={16}/>{notice}<button onClick={() => setNotice('')} aria-label="إغلاق"><X size={14}/></button></div>}
  </div>
}

const ProductCard = memo(function ProductCard({ product, onOpen, lang }: { product: Product; onOpen: (product: Product) => void; lang: 'ar' | 'en' }) {
  const image = product.images[0]
  const displayPrice = product.variants.length
    ? Math.min(...product.variants.map(variant => Number(variant.price_override ?? product.base_price)))
    : Number(product.base_price)
  const soldOut = product.variants.length > 0 && product.variants.every(variant => !variant.in_stock)
  return <article className="product-card"><button className="product-image" onClick={() => onOpen(product)} aria-label={`عرض ${product.name_ar}`}>
    {image ? <img src={productImageUrl(image.path) || ''} alt={image.alt_ar || product.name_ar} loading="lazy" decoding="async" width={600} height={800} sizes="(max-width: 640px) 48vw, (max-width: 900px) 30vw, 23vw" onError={e => { e.currentTarget.style.display = 'none' }}/> : <div className="image-placeholder"><span>DWLY<br/><small>{lang === 'ar' ? 'مفيش صورة' : 'NO IMAGE'}</small></span></div>}
    {product.is_featured && <span className="product-tag">{lang === 'ar' ? 'اختيار DWLY' : 'DWLY PICK'}</span>}{soldOut && <span className="product-tag sold-out">{lang === 'ar' ? 'خلص من المخزون' : 'SOLD OUT'}</span>}<span className="quick-view">{lang === 'ar' ? 'شوف المنتج' : 'QUICK VIEW'} <ArrowUpLeft size={15}/></span>
  </button><div className="product-info"><div><span className="product-category">{lang === 'en' ? (product.category?.name_en || product.category?.name_ar || 'DWLY EGY') : (product.category?.name_ar || 'DWLY EGY')}</span><h3>{lang === 'en' ? (product.name_en || 'Product') : product.name_ar}</h3></div><div className="product-prices"><b>{money(displayPrice, lang)}</b>{product.compare_at_price && <del>{money(product.compare_at_price, lang)}</del>}</div></div><button className="card-open" onClick={() => onOpen(product)}>{lang === 'ar' ? 'اختار المقاس واللون' : 'SELECT OPTIONS'} <ArrowLeft size={15}/></button></article>
})
function ProductDetail({ product, selected, onSelect, onBack, onAdd, lang }: { product: Product; selected: ProductVariant | null; onSelect: (v: ProductVariant) => void; onBack: () => void; onAdd: () => void; lang: 'ar' | 'en' }) {
  const [activeImage, setActiveImage] = useState(0)
  const image = product.images[activeImage]
  const sizes = [...new Map(product.variants.filter(v => v.size).map(v => [v.size!.id, v.size!])).values()]
  const colors = [...new Map(product.variants.filter(v => v.color).map(v => [v.color!.id, v.color!])).values()]
  return <main className="detail-page page-transition"><button className="back-link" onClick={onBack}><ArrowLeft size={16}/>{lang === 'ar' ? 'ارجع للمنتجات' : 'BACK TO SHOP'}</button><div className="detail-layout"><div className="detail-gallery"><div className="detail-main-image">{image ? <img src={productImageUrl(image.path) || ''} alt={image.alt_ar || product.name_ar} loading={activeImage === 0 ? 'eager' : 'lazy'} decoding="async" width={800} height={1000} onError={e => { e.currentTarget.style.display = 'none' }}/> : <div className="image-placeholder"><span>DWLY</span></div>}</div><div className="detail-thumbs">{product.images.map((img, index) => <button className={index === activeImage ? 'selected' : ''} key={img.id} onClick={() => setActiveImage(index)}><img src={productImageUrl(img.path) || ''} alt={img.alt_ar || ''} loading="lazy" decoding="async" width={65} height={78} onError={e => { e.currentTarget.style.display = 'none' }}/></button>)}</div></div><div className="detail-copy"><span className="eyebrow">{lang === 'en' ? (product.category?.name_en || product.category?.name_ar || 'DWLY EGY') : (product.category?.name_ar || 'DWLY EGY')}</span><h1>{lang === 'en' ? (product.name_en || 'Product') : product.name_ar}</h1><div className="detail-price">{money(Number(selected?.price_override ?? product.base_price), lang)}{product.compare_at_price && <del>{money(product.compare_at_price, lang)}</del>}</div><p>{lang === 'en' ? (product.description_en || 'Product details are coming soon.') : (product.description_ar || 'تفاصيل المنتج هتظهر هنا أول ما نضيفها.')}</p>
    {sizes.length > 0 && <div className="variant-group"><label>{lang === 'ar' ? 'المقاس' : 'SIZE'}</label><div className="size-options">{sizes.map(size => { const variant = product.variants.find(v => v.size?.id === size.id && (!selected?.color || v.color?.id === selected.color.id)); return <button key={size.id} disabled={!variant || variant.in_stock === false} className={selected?.size?.id === size.id ? 'chosen' : ''} onClick={() => variant && onSelect(variant)}>{size.label}</button> })}</div></div>}
    {colors.length > 0 && <div className="variant-group"><label>{lang === 'ar' ? 'اللون' : 'COLOR'} {selected?.color && <span>· {lang === 'en' ? (selected.color.name_en || 'Color') : selected.color.name_ar}</span>}</label><div className="color-options">{colors.map(color => { const variant = product.variants.find(v => v.color?.id === color.id && (!selected?.size || v.size?.id === selected.size.id)); return <button key={color.id} disabled={!variant || variant.in_stock === false} className={selected?.color?.id === color.id ? 'chosen' : ''} style={{ '--swatch': color.hex } as React.CSSProperties} onClick={() => variant && onSelect(variant)} aria-label={color.name_ar}><i/></button> })}</div></div>}
    {product.variants.length === 0 ? <p className="muted">{lang === 'ar' ? 'المنتج ده مفيش له اختيارات متاحة دلوقتي.' : 'No published options are currently available.'}</p> : <button className="primary-btn full-btn" disabled={!selected || selected.in_stock === false} onClick={onAdd}>{selected?.in_stock === false ? (lang === 'ar' ? 'مش متاح دلوقتي' : 'CURRENTLY UNAVAILABLE') : (lang === 'ar' ? 'ضيف للسلة' : 'ADD TO BAG')} <ShoppingBag size={17}/></button>}
    <div className="detail-assurance"><span>{lang === 'ar' ? '01 — منتجات من المتجر' : '01 — AUTHENTIC STORE PRODUCTS'}</span><span>{lang === 'ar' ? '02 — بنتأكد من التوفر وقت الإضافة' : '02 — LIVE STOCK CHECK AT ADD TO BAG'}</span></div>
  </div></div></main>
}


type ShippingZone = { id: number; name_ar: string; fee: number | null; is_available: boolean }
type CartQuote = { subtotal: number; shipping_fee: number; discount_amount: number; total: number; lines: Array<{name:string;size:string|null;color:string|null;quantity:number;unit_price:number;line_total:number}> }
function orderStatusLabel(status: string, lang: 'ar' | 'en' = 'ar') {
  const labels: Record<string, { ar: string; en: string }> = {
    pending: { ar: 'تحت المراجعة', en: 'Pending review' }, confirmed: { ar: 'اتأكد', en: 'Confirmed' }, processing: { ar: 'بيتجهّز', en: 'Being prepared' },
    shipped: { ar: 'اتشحن', en: 'Shipped' }, out_for_delivery: { ar: 'في الطريق ليك', en: 'Out for delivery' }, delivered: { ar: 'اتسلّم', en: 'Delivered' },
    cancelled: { ar: 'اتلغى', en: 'Cancelled' }, refunded: { ar: 'تم رد المبلغ', en: 'Refunded' }
  }
  return labels[status]?.[lang] || status
}
function CheckoutPanel({ session, onClose, onSuccess, lang }: { session: Session; onClose:()=>void; onSuccess:(order:{order_number:string;total:number})=>void; lang: 'ar' | 'en' }) {
  const [zones,setZones] = useState<ShippingZone[]>([])
  const [zoneId,setZoneId] = useState('')
  const [name,setName] = useState(String(session.user.user_metadata?.full_name || ''))
  const [phoneValue,setPhoneValue] = useState(String(session.user.user_metadata?.phone || ''))
  const [city,setCity] = useState('')
  const [address,setAddress] = useState('')
  const [notes,setNotes] = useState('')
  const [discount,setDiscount] = useState('')
  const [quote,setQuote] = useState<CartQuote|null>(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [terms,setTerms] = useState(false)
  const [saveAddress,setSaveAddress] = useState(true)
  const [savedAddresses,setSavedAddresses] = useState<Array<{id:string;recipient_name:string;phone:string;governorate_id:number;city:string;address_line:string;delivery_notes:string|null}>>([])
  const keyRef = useRef<string|null>(null)
  const storageKey = `dwly_checkout_idempotency_${session.user.id}`
  useEffect(() => {
    if (!supabase) return
    let active=true
    Promise.all([
      supabase.from('shipping_zones').select('id,name_ar,fee,is_available').eq('is_available',true).order('id'),
      supabase.from('addresses').select('id,recipient_name,phone,governorate_id,city,address_line,delivery_notes').eq('user_id',session.user.id).order('created_at',{ascending:false})
    ]).then(([z,a])=>{ if(!active)return; if(z.error) setError('مش قادرين نحمّل مناطق التوصيل دلوقتي.'); else { setZones(z.data||[]); const cairo=(z.data||[]).find(x=>x.name_ar==='القاهرة'); if(cairo) setZoneId(String(cairo.id)) }; if(!a.error) setSavedAddresses(a.data||[]) })
    return ()=>{active=false}
  },[session.user.id])
  const calculate = async () => {
    if(!supabase || !zoneId){setError('اختار المحافظة الأول.');return}
    setBusy(true);setError('');
    const {data,error:rpcError}=await supabase.rpc('quote_cart',{p_governorate_id:Number(zoneId),p_discount_code:discount.trim()||null})
    if(rpcError){setQuote(null);setError(readableCheckoutError(rpcError.message, lang));} else setQuote(data as CartQuote)
    setBusy(false)
  }
  const submit = async (event:React.FormEvent) => {
    event.preventDefault(); if(!supabase)return
    if(!terms){setError('لازم توافق على شروط الطلب الأول.');return}
    if(!quote){await calculate();setError('راجع حساب الطلب، وبعدها اضغط تأكيد الطلب تاني.');return}
    if(!keyRef.current){keyRef.current=localStorage.getItem(storageKey)||crypto.randomUUID();localStorage.setItem(storageKey,keyRef.current)}
    setBusy(true);setError('')
    const {data,error:rpcError}=await supabase.rpc('place_order',{
      p_customer_name:name.trim(),p_phone:phoneValue.trim(),p_governorate_id:Number(zoneId),p_city:city.trim(),p_address_line:address.trim(),
      p_delivery_notes:notes.trim()||null,p_payment_method:'cod',p_discount_code:discount.trim()||null,p_terms_accepted:true,p_idempotency_key:keyRef.current
    })
    if(rpcError){setError(readableCheckoutError(rpcError.message, lang)+' لو النت فصل، جرّب تاني من نفس الصفحة. بيانات الطلب محفوظة عشان مايتسجلش مرتين.');setBusy(false);return}
    localStorage.removeItem(storageKey)
    if(saveAddress){const {data:existingAddress}=await supabase.from('addresses').select('id').eq('user_id',session.user.id).eq('recipient_name',name.trim()).eq('phone',phoneValue.trim()).eq('governorate_id',Number(zoneId)).eq('city',city.trim()).eq('address_line',address.trim()).limit(1); if(!existingAddress?.length){const {error:addressError}=await supabase.from('addresses').insert({user_id:session.user.id,recipient_name:name.trim(),phone:phoneValue.trim(),governorate_id:Number(zoneId),city:city.trim(),address_line:address.trim(),delivery_notes:notes.trim()||null,is_default:savedAddresses.length===0}); if(addressError) setError('طلبك اتسجل، بس مقدرناش نحفظ العنوان في حسابك.');}}
    onSuccess({order_number:String(data.order_number),total:Number(data.total)})
    setBusy(false)
  }
  const chooseAddress=(id:string)=>{const a=savedAddresses.find(x=>x.id===id);if(!a)return;setName(a.recipient_name);setPhoneValue(a.phone);setZoneId(String(a.governorate_id));setCity(a.city);setAddress(a.address_line);setNotes(a.delivery_notes||'');setQuote(null)}
  return <div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}><section className="checkout-panel"><div className="drawer-head"><div><span className="eyebrow">{lang === 'ar' ? 'إتمام الطلب بأمان' : 'SECURE CHECKOUT'}</span><h2>{lang === 'ar' ? 'بيانات التوصيل' : 'DELIVERY DETAILS'}</h2></div><button className="icon-btn" onClick={onClose} disabled={busy} aria-label="إغلاق"><X/></button></div>
    {savedAddresses.length>0&&<label>{lang === 'ar' ? 'استخدم عنوان محفوظ' : 'USE A SAVED ADDRESS'}<select defaultValue="" onChange={e=>chooseAddress(e.target.value)}><option value="">{lang === 'ar' ? 'عنوان جديد' : 'NEW ADDRESS'}</option>{savedAddresses.map(a=><option key={a.id} value={a.id}>{a.recipient_name} — {a.city} — {a.address_line}</option>)}</select></label>}
    <form className="checkout-form" onSubmit={submit}><label>{lang === 'ar' ? 'اسمك بالكامل' : 'FULL NAME'}<input required value={name} onChange={e=>{setName(e.target.value);setQuote(null)}}/></label><label>{lang === 'ar' ? 'رقم الموبايل' : 'PHONE NUMBER'}<input required inputMode="tel" value={phoneValue} onChange={e=>{setPhoneValue(e.target.value);setQuote(null)}}/></label><label>{lang === 'ar' ? 'المحافظة' : 'GOVERNORATE'}<select required value={zoneId} onChange={e=>{setZoneId(e.target.value);setQuote(null)}}><option value="">{lang === 'ar' ? 'اختار المحافظة' : 'SELECT GOVERNORATE'}</option>{zones.map(z=><option key={z.id} value={z.id}>{z.name_ar} — {money(Number(z.fee), lang)}</option>)}</select></label><label>{lang === 'ar' ? 'المدينة أو المنطقة' : 'CITY / AREA'}<input required value={city} onChange={e=>{setCity(e.target.value);setQuote(null)}}/></label><label className="wide-field">{lang === 'ar' ? 'العنوان بالتفصيل' : 'FULL ADDRESS'}<input required value={address} onChange={e=>{setAddress(e.target.value);setQuote(null)}}/></label><label className="wide-field">{lang === 'ar' ? 'علامة مميزة أو ملاحظات (اختياري)' : 'LANDMARK / NOTES (OPTIONAL)'}<textarea value={notes} onChange={e=>{setNotes(e.target.value);setQuote(null)}}/></label><label className="wide-field">{lang === 'ar' ? 'كود الخصم (اختياري)' : 'DISCOUNT CODE (OPTIONAL)'}<div className="discount-entry"><input value={discount} onChange={e=>{setDiscount(e.target.value.toUpperCase());setQuote(null)}} placeholder="DISCOUNT CODE"/><button type="button" className="outline-btn" onClick={()=>void calculate()} disabled={busy}>{lang === 'ar' ? 'طبّق واحسب' : 'APPLY & CALCULATE'}</button></div></label>
    <label className="check-line wide-field"><input type="checkbox" checked={saveAddress} onChange={e=>setSaveAddress(e.target.checked)}/> {lang === 'ar' ? 'احفظ العنوان في حسابي' : 'SAVE THIS ADDRESS TO MY ACCOUNT'}</label><label className="check-line wide-field"><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)}/> {lang === 'ar' ? 'موافق على بيانات الطلب وشروط الشراء' : 'I AGREE TO THE ORDER DETAILS AND TERMS'}</label>
    {quote&&<div className="quote-summary wide-field"><div><span>{lang === 'ar' ? 'مجموع المنتجات' : 'SUBTOTAL'}</span><b>{money(Number(quote.subtotal), lang)}</b></div><div><span>{lang === 'ar' ? 'التوصيل' : 'SHIPPING'}</span><b>{money(Number(quote.shipping_fee), lang)}</b></div><div><span>{lang === 'ar' ? 'الخصم' : 'DISCOUNT'}</span><b>− {money(Number(quote.discount_amount), lang)}</b></div><div className="quote-total"><span>{lang === 'ar' ? 'الإجمالي' : 'TOTAL'}</span><strong>{money(Number(quote.total), lang)}</strong></div></div>}
    {error&&<p className="form-error wide-field">{error}</p>}<button type="button" className="outline-btn full-btn wide-field" onClick={()=>void calculate()} disabled={busy}>{busy ? (lang === 'ar' ? 'بنجهّز...' : 'PROCESSING...') : (lang === 'ar' ? 'احسب إجمالي الطلب' : 'CALCULATE TOTAL')}</button><button className="primary-btn full-btn wide-field" disabled={busy||!terms}>{busy ? (lang === 'ar' ? 'بنأكد طلبك...' : 'CONFIRMING...') : (lang === 'ar' ? 'أكد الطلب — الدفع عند الاستلام' : 'PLACE ORDER — CASH ON DELIVERY')}</button></form>
    <p className="checkout-note">{lang === 'ar' ? 'السعر والمخزون والتوصيل والخصم يعاد التحقق منها داخل PostgreSQL عند تسجيل الطلب. لا يتم تنفيذ دفع إلكتروني.' : 'Price, stock, shipping and discounts are revalidated by PostgreSQL when the order is placed. No online payment is processed.'}</p></section></div>
}
function readableCheckoutError(message:string, lang: 'ar' | 'en' = 'ar'){
  const m=message.toUpperCase();
  if(m.includes('EMAIL_NOT_VERIFIED'))return lang === 'ar' ? 'أكد الإيميل بتاعك الأول عشان تكمل الطلب.' : 'Please verify your email before placing an order.';
  if(m.includes('CART_EMPTY'))return lang === 'ar' ? 'السلة فاضية.' : 'Your bag is empty.';
  if(m.includes('INSUFFICIENT_STOCK'))return lang === 'ar' ? 'الكمية اللي طلبتها مبقتش متاحة.' : 'The requested quantity is no longer available.';
  if(m.includes('SHIPPING_UNAVAILABLE'))return lang === 'ar' ? 'التوصيل مش متاح للمحافظة دي.' : 'Delivery is not available in this governorate.';
  if(m.includes('INVALID_DISCOUNT'))return lang === 'ar' ? 'كود الخصم مش صحيح أو شروطه مش متحققة.' : 'That discount code is invalid or does not meet the requirements.';
  if(m.includes('IDEMPOTENCY_KEY_REUSED'))return lang === 'ar' ? 'بيانات الطلب مختلفة عن محاولة سابقة. كلّمنا قبل ما تعمل طلب جديد.' : 'This order key was already used with different details. Contact support before trying again.';
  if(m.includes('INVALID_PHONE'))return lang === 'ar' ? 'رقم الموبايل مش صحيح.' : 'Please enter a valid phone number.';
  return lang === 'ar' ? 'مقدرناش نأكد الطلب دلوقتي. جرّب تاني.' : 'We could not confirm your order. Please try again.';
}

function AccountPage(props: {
  lang: 'ar' | 'en'; onSocialAuth: (provider: 'google' | 'facebook') => void; socialAuthBusy: 'google' | 'facebook' | null;
  session: Session | null; authReady: boolean; authMode: 'signin' | 'signup'; setAuthMode: (v: 'signin' | 'signup') => void;
  email: string; setEmail: (v: string) => void; password: string; setPassword: (v: string) => void; fullName: string; setFullName: (v: string) => void;
  phone: string; setPhone: (v: string) => void; busy: boolean; error: string; onSubmit: (e: React.FormEvent) => void; onSignOut: () => void;
}) {
  const [orders, setOrders] = useState<Array<{id:string;order_number:string;status:string;total:number;created_at:string}>>([])
  const [ordersBusy, setOrdersBusy] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  useEffect(() => {
    if (!props.session || !supabase) return
    let active = true
    setOrdersBusy(true); setOrdersError('')
    supabase.from('orders').select('id,order_number,status,total,created_at').eq('user_id', props.session.user.id).order('created_at', {ascending:false}).limit(25)
      .then(({data,error}) => { if (!active) return; if (error) setOrdersError('مش قادرين نحمّل طلباتك. حدّث الصفحة وجرب تاني.'); else setOrders(data || []); setOrdersBusy(false) })
    return () => { active = false }
  }, [props.session?.user.id])
  if (!props.authReady) return <div className="state-panel"><LoaderCircle className="spin"/> {props.lang === 'ar' ? 'بنتأكد من حسابك...' : 'CHECKING ACCOUNT...'}</div>
  if (props.session) return <main className="account-page page-transition"><span className="eyebrow">{props.lang === 'ar' ? 'حساب DWLY' : 'MY DWLY'}</span><h1>{props.lang === 'ar' ? 'أهلًا بيك' : 'WELCOME BACK'}</h1><p>{props.session.user.email}</p><div className="account-panel"><UserRound/><div><b>{props.lang === 'ar' ? 'أنت مسجّل دخول' : 'YOU ARE SIGNED IN'}</b><small>{props.lang === 'ar' ? 'تقدر تتابع طلباتك من هنا.' : 'Track your orders and account activity here.'}</small></div></div><section className="orders-panel"><div className="section-heading"><div><span className="eyebrow">{props.lang === 'ar' ? 'سجل الطلبات' : 'ORDER HISTORY'}</span><h2>{props.lang === 'ar' ? 'طلباتي' : 'MY ORDERS'}</h2></div></div>{ordersBusy ? <p>{props.lang === 'ar' ? 'بنحمّل طلباتك...' : 'LOADING ORDERS...'}</p> : ordersError ? <p className="form-error">{props.lang === 'ar' ? ordersError : 'We could not load your orders. Please refresh and try again.'}</p> : orders.length === 0 ? <p>{props.lang === 'ar' ? 'لسه معملتش أي طلبات.' : 'NO ORDERS ON YOUR ACCOUNT YET.'}</p> : orders.map(order => <article className="order-row" key={order.id}><div><b>{order.order_number}</b><small>{new Date(order.created_at).toLocaleDateString('ar-EG')}</small></div><span>{orderStatusLabel(order.status, props.lang)}</span><strong>{money(Number(order.total), props.lang)}</strong></article>)}</section><button className="outline-btn" onClick={props.onSignOut}>{props.lang === 'ar' ? 'سجّل خروج' : 'SIGN OUT'}</button></main>
  return <main className="account-page"><span className="eyebrow">{props.lang === 'ar' ? 'أهلًا بيك في DWLY' : 'WELCOME TO DWLY'}</span><h1>{props.lang === 'en' ? (props.authMode === 'signin' ? 'SIGN IN.' : 'CREATE ACCOUNT.') : (props.authMode === 'signin' ? 'سجّل دخولك.' : 'حساب جديد.')}</h1><p>{props.lang === 'ar' ? 'سجّل دخولك عشان تتابع طلباتك وتكمّل الشراء بسهولة.' : 'Sign in to manage your shopping experience.'}</p><form className="auth-form" onSubmit={props.onSubmit}>
    {props.authMode === 'signup' && <><label>{props.lang === 'ar' ? 'اسمك بالكامل' : 'FULL NAME'}<input required value={props.fullName} onChange={e => props.setFullName(e.target.value)} autoComplete="name"/></label><label>{props.lang === 'ar' ? 'رقم الموبايل' : 'PHONE NUMBER'}<input required value={props.phone} onChange={e => props.setPhone(e.target.value)} autoComplete="tel" inputMode="tel"/></label></>}
    <label>{props.lang === 'ar' ? 'الإيميل' : 'EMAIL ADDRESS'}<input type="email" required value={props.email} onChange={e => props.setEmail(e.target.value)} autoComplete="email"/></label><label>{props.lang === 'ar' ? 'كلمة السر' : 'PASSWORD'}<input type="password" required minLength={8} value={props.password} onChange={e => props.setPassword(e.target.value)} autoComplete={props.authMode === 'signin' ? 'current-password' : 'new-password'}/></label>
    <div className="social-auth-divider"><span>{props.lang === 'ar' ? 'أو كمّل بحسابك' : 'OR CONTINUE WITH'}</span></div><div className="social-auth-buttons"><button type="button" className="social-auth-btn" onClick={() => props.onSocialAuth('google')} disabled={props.socialAuthBusy !== null || !isSupabaseConfigured}><b className="google-glyph">G</b><span>{props.lang === 'ar' ? 'كمّل بـ Google' : 'Continue with Google'}</span>{props.socialAuthBusy === 'google' && <LoaderCircle className="spin" size={15}/>}</button><button type="button" className="social-auth-btn" onClick={() => props.onSocialAuth('facebook')} disabled={props.socialAuthBusy !== null || !isSupabaseConfigured}><b className="facebook-glyph">f</b><span>{props.lang === 'ar' ? 'كمّل بـ Facebook' : 'Continue with Facebook'}</span>{props.socialAuthBusy === 'facebook' && <LoaderCircle className="spin" size={15}/>}</button></div>
    {props.error && <p className="form-error">{props.error}</p>}<button className="primary-btn full-btn" disabled={props.busy || !isSupabaseConfigured}>{props.busy ? <LoaderCircle className="spin"/> : <LogIn size={17}/>} {props.lang === 'en' ? (props.authMode === 'signin' ? 'SIGN IN' : 'CREATE ACCOUNT') : (props.authMode === 'signin' ? 'دخول' : 'اعمل حساب')}</button>
    <button type="button" className="text-btn" onClick={() => props.setAuthMode(props.authMode === 'signin' ? 'signup' : 'signin')}>{props.lang === 'en' ? (props.authMode === 'signin' ? 'NEW TO DWLY? CREATE AN ACCOUNT' : 'ALREADY A MEMBER? SIGN IN') : (props.authMode === 'signin' ? 'لسه معندكش حساب؟ اعمل حساب جديد' : 'عندك حساب؟ سجّل دخولك')}</button>
  </form></main>
}