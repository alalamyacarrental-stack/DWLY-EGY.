import React from 'react'
const photo=(id:string)=>'https://images.unsplash.com/'+id+'?auto=format&fit=crop&w=720&q=84'
const products=[
['تيشيرت كور أسود','Core Heavy Tee — Black','T-SHIRT',690,'قطن ثقيل بقصة مستقيمة.','S / M / L / XL','أسود · أوف وايت','photo-1521572163474-6864f9cf17ab'],
['تيشيرت كور أوف وايت','Core Heavy Tee — Ivory','T-SHIRT',690,'قطن ناعم بقصة يومية.','S / M / L / XL','أوف وايت · أسود','photo-1503342217505-b0a15ec3261c'],
['تيشيرت DWLY برتقالي','DWLY Orange Tee','T-SHIRT',740,'قطعة بلون توقيعي وقصة relaxed.','S / M / L / XL','برتقالي · أسود','photo-1529139574466-a303027c1d8b'],
['تيشيرت فحمي ثقيل','Heavy Charcoal Tee','T-SHIRT',720,'خامة ثقيلة وتشطيب هادئ.','S / M / L / XL','فحمي · رمادي','photo-1503341455253-b2e723bb3dbb'],
['هودي أساسي أسود','Essential Hoodie — Black','HOODIE',1490,'هودي بوزن مريح وسطح قطني ناعم.','S / M / L / XL','أسود · أوف وايت','photo-1556821840-3a63f95609a7'],
['هودي أساسي أوف وايت','Essential Hoodie — Ivory','HOODIE',1490,'قصة واسعة وغطاء رأس بتفاصيل نظيفة.','S / M / L / XL','أوف وايت · أسود','photo-1578681994506-b8f463449011'],
['هودي يوتيليتي','Utility Hoodie','HOODIE',1590,'تفاصيل عملية وبنية واضحة للطبقات.','S / M / L / XL','أسود · زيتي','photo-1578768079052-aa76e52ff62e'],
['هودي فورم أزرق','Blue Form Hoodie','HOODIE',1590,'درجة أزرق هادئة بقصة relaxed.','S / M / L / XL','أزرق · فحمي','photo-1551488831-00ddcb6c6bd3'],
['سويتشيرت أسود مريح','Relaxed Sweatshirt — Black','SWEATSHIRT',1190,'طبقة داخلية ناعمة وكتف ساقط.','S / M / L / XL','أسود · رمادي','photo-1620799140408-edc6dcb6d633'],
['سويتشيرت أوف وايت','Relaxed Sweatshirt — Ivory','SWEATSHIRT',1190,'قصة يومية بسيطة للارتداء المتعدد.','S / M / L / XL','أوف وايت · أسود','photo-1618354691373-d851c5c3a990'],
['أوفرشيرت حجري','Stone Overshirt','OVERSHIRT',1290,'قميص طبقات بخامة متينة وجيوب عملية.','S / M / L / XL','حجري · أسود','photo-1598033129183-c4f50c736f10'],
['أوفرشيرت يوتيليتي زيتي','Olive Utility Overshirt','OVERSHIRT',1390,'درجة زيتية وتفاصيل عملية.','S / M / L / XL','زيتي · حجري','photo-1596755389378-c31d21fd1273'],
['بنطلون وايد أسود','Wide Trouser — Black','TROUSERS',1390,'قصة واسعة وخطوط مستقيمة.','30 / 32 / 34 / 36','أسود · حجري','photo-1506629905607-d9a9c1e5f9a1'],
['بنطلون كارغو حجري','Stone Cargo Pant','TROUSERS',1590,'جيوب utility وتفاصيل عملية.','30 / 32 / 34 / 36','حجري · أسود','photo-1515886657613-9f3515b0c78f'],
['سنيكر كورت أوف وايت','Court Sneaker — Ivory','SNEAKERS',2190,'تصميم low-top بخطوط بسيطة.','40 / 41 / 42 / 43 / 44','أوف وايت · أسود','photo-1495555961986-6d4c1ecb7be3'],
['سنيكر رانر أسود','Runner Sneaker — Black','SNEAKERS',2490,'طبقات خامات وتوسيد للحركة اليومية.','40 / 41 / 42 / 43 / 44','أسود · رمادي','photo-1542291026-7eec264c27ff'],
['شنطة كروس يوتيليتي','Utility Crossbody','BAG',890,'شنطة بحزام قابل للتعديل وتقسيم عملي.','ONE SIZE','أسود · زيتي','photo-1553062407-98eeb64c6a62'],
['شنطة توت كانفاس فحمية','Canvas Tote — Charcoal','BAG',490,'كانفاس متين ومساحة واسعة.','ONE SIZE','فحمي · أوف وايت','photo-1584917865442-de89df76afd3'],
['كاب ستراكتشر أسود','Structured Cap — Black','ACCESSORY',590,'كاب six-panel ببنية ثابتة وقفل قابل للتعديل.','ADJUSTABLE','أسود · أوف وايت','photo-1588850561407-ed78c282e89b'],
['كاب ستراكتشر أوف وايت','Structured Cap — Ivory','ACCESSORY',590,'تصميم بسيط بدرجة فاتحة.','ADJUSTABLE','أوف وايت · أسود','photo-1521369479027-3f6e6f8e3d0c']
] as const
export default function DwlyProposedHero(){
 const move=(e:React.PointerEvent<HTMLElement>)=>{if(e.pointerType==='touch')return;const r=e.currentTarget.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;e.currentTarget.querySelectorAll<HTMLElement>('[data-depth]').forEach(el=>{const d=Number(el.dataset.depth||1);el.style.setProperty('--px',(x*-24*d)+'px');el.style.setProperty('--py',(y*-20*d)+'px')})}
 const reset=(e:React.PointerEvent<HTMLElement>)=>e.currentTarget.querySelectorAll<HTMLElement>('[data-depth]').forEach(el=>{el.style.setProperty('--px','0px');el.style.setProperty('--py','0px')})
 return <section className="dwly-proposed-hero" onPointerMove={move} onPointerLeave={reset} aria-labelledby="dwly-proposed-title">
  <div className="dwly-proposed-field" aria-label="20 proposed collection product cards">{products.map((p,i)=><article className="dwly-proposed-card" data-depth={String((i%4+1)*.35)} key={i}>
   <div className="dwly-proposed-photo"><img src={photo(p[7])} alt={p[1]} loading={i<8?'eager':'lazy'} decoding="async"/></div>
   <div className="dwly-proposed-meta"><span>{String(i+1).padStart(2,'0')} / {p[2]}</span><b>{p[0]}</b><small>{p[1]}</small><strong>{p[3].toLocaleString('en-EG')} EGP</strong></div>
   <div className="dwly-proposed-details"><p>{p[4]}</p><span>المقاسات: {p[5]}</span><span>الألوان: {p[6]}</span></div>
  </article>)}</div>
  <div className="dwly-central-stage"><span className="dwly-stage-kicker">DWLY EGY / FOUNDING EDITION · 001—020</span><h1 id="dwly-proposed-title">FORM<br/><em>IN MOTION.</em></h1><p>مجموعة تأسيسية مقترحة من 20 قطعة — تصميم واستكشاف بصري.</p><div className="dwly-stage-rule"><i/> PROPOSED COLLECTION <i/></div><b className="dwly-not-for-sale">غير مؤكدة المخزون · غير متاحة للبيع حاليًا</b><span className="dwly-stage-index">20 OBJECTS / CAIRO, EGYPT</span></div>
  <div className="dwly-hero-footnote"><span>DWLY / ORIGINAL 3D BRAND UNIVERSE</span><span>HOVER TO EXPLORE · VISUAL CONCEPT ONLY</span></div>
 </section>
}