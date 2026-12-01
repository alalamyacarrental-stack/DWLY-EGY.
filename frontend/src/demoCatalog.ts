import type { Product } from './types'

// Entirely client-side sample catalog. No database writes or production storage paths.
// Remote Unsplash image URLs are illustrative product photography for design evaluation.
const photoSets = [
 ['photo-1521572163474-6864f9cf17ab','photo-1503342217505-b0a15ec3261c','photo-1529139574466-a303027c1d8b'],
 ['photo-1521572163474-6864f9cf17ab','photo-1503342217505-b0a15ec3261c'],
 ['photo-1521572163474-6864f9cf17ab','photo-1529139574466-a303027c1d8b'],
 ['photo- sweatshirt','photo- hoodie'],
 ['photo- hoodie','photo-1529139574466-a303027c1d8b'],
 ['photo-1529139574466-a303027c1d8b','photo-1521572163474-6864f9cf17ab'],
 ['photo- trousers','photo-1506629905607-d9a9c1e5f9a1'],
 ['photo-1506629905607-d9a9c1e5f9a1','photo- trousers'],
 ['photo-1506629905607-d9a9c1e5f9a1','photo-1529139574466-a303027c1d8b'],
 ['photo- sneakers','photo- sneaker2'],
 ['photo- sneaker2','photo- sneakers'],
 ['photo- sneakers','photo- sneaker2'],
 ['photo- bag','photo- bag2'],
 ['photo- bag2','photo- bag'],
 ['photo- accessories','photo- bag'],
 ['photo- accessories','photo-1529139574466-a303027c1d8b'],
]
const known = {
 'photo- sweatshirt':'photo-1556821840-3a63f95609a7',
 'photo- hoodie':'photo-1556821840-3a63f95609a7',
 'photo- trousers':'photo-151った',
 'photo- sneakers':'photo-1542291026-7eec264c27ff',
 'photo- sneaker2':'photo-149 ?????',
 'photo- bag':'photo-1553062407-98eeb64c6a62',
 'photo- bag2':'photo-1584917865442-de89df76afd3',
 'photo- accessories':'photo-1523170335258-f5ed11844a49',
}
const productsData = [
 {en:'Heavyweight Box Tee',ar:'تيشيرت بوكسّي ثقيل',cat:'tees',catAr:'تيشيرتات',gender:'unisex',price:690,desc:'قطن ثقيل بملمس ناعم، كتف ساقط وقصة واسعة بتوازن مدروس.'},
 {en:'Core Oversized Tee',ar:'تيشيرت أوفرسايزد أساسي',cat:'tees',catAr:'تيشيرتات',gender:'men',price:590,desc:'قطعة يومية بقصة مريحة وخامة قطنية عالية الجودة.'},
 {en:'Studio Graphic Tee',ar:'تيشيرت ستوديو جرافيك',cat:'tees',catAr:'تيشيرتات',gender:'unisex',price:740,desc:'جرافيك محدود على خامة قطنية وقصة relaxed.'},
 {en:'Loopback Hoodie',ar:'هودي لوب باك',cat:'hoodies',catAr:'هوديز وسويتشيرتات',gender:'unisex',price:1490,desc:'هودي بملمس loopback، وزن مريح وتفاصيل تشطيب نظيفة.'},
 {en:'Form Zip Sweatshirt',ar:'سويتشيرت فورم بسوستة',cat:'hoodies',catAr:'هوديز وسويتشيرتات',gender:'men',price:1590,desc:'سويتشيرت بسوستة كاملة وياقة مرتفعة وقصة مستقيمة.'},
 {en:'Relaxed Crew Sweat',ar:'سويتشيرت كرو مريح',cat:'hoodies',catAr:'هوديز وسويتشيرتات',gender:'women',price:1190,desc:'قصة واسعة وكتف منخفض، مثالي للطبقات اليومية.'},
 {en:'Utility Overshirt',ar:'قميص يوتيليتي',cat:'shirts',catAr:'قمصان',gender:'men',price:1290,desc:'قميص طبقات بجيوب عملية وخامة متينة بملمس ناعم.'},
 {en:'Clean Poplin Shirt',ar:'قميص بوبلين نظيف',cat:'shirts',catAr:'قمصان',gender:'unisex',price:1090,desc:'بوبلين خفيف وقصة relaxed تصلح للارتداء المفتوح أو المغلق.'},
 {en:'Everyday Linen Blend',ar:'قميص لينين يومي',cat:'shirts',catAr:'قمصان',gender:'women',price:1190,desc:'مزيج لينين بتهوية جيدة وخطوط بسيطة.'},
 {en:'Wide Leg Trouser',ar:'بنطلون وايد ليج',cat:'trousers',catAr:'بناطيل',gender:'unisex',price:1390,desc:'بنطلون واسع بخط مستقيم وخصر مريح.'},
 {en:'Urban Cargo Pant',ar:'بنطلون كارغو أوربان',cat:'trousers',catAr:'بناطيل',gender:'men',price:1590,desc:'كارغو بجيوب متعددة وتفاصيل utility عملية.'},
 {en:'Tapered Easy Pant',ar:'بنطلون إيزي تيبرد',cat:'trousers',catAr:'بناطيل',gender:'women',price:1290,desc:'قصة tapered مرنة وسهلة التنسيق.'},
 {en:'Court Low Sneaker',ar:'سنيكر كورت لو',cat:'shoes',catAr:'أحذية',gender:'unisex',price:2190,desc:'سنيكر low-top بخطوط نظيفة ونعل يومي مريح.'},
 {en:'Runner 02',ar:'سنيكر رانر 02',cat:'shoes',catAr:'أحذية',gender:'unisex',price:2490,desc:'تصميم runner بطبقات خامات وتوسيد للاستخدام اليومي.'},
 {en:'Everyday Crossbody',ar:'شنطة كروس بودي يومية',cat:'bags',catAr:'شنط وإكسسوارات',gender:'unisex',price:890,desc:'شنطة صغيرة منظمة بحزام قابل للتعديل.'},
 {en:'Canvas Tote',ar:'شنطة كانفاس توت',cat:'bags',catAr:'شنط وإكسسوارات',gender:'unisex',price:490,desc:'كانفاس متين ومساحة عملية للاستخدام اليومي.'},
]
const colors=[{ar:'أسود',en:'Black',hex:'#17171B'},{ar:'أوف وايت',en:'Off White',hex:'#E9E2D6'},{ar:'برتقالي',en:'DWLY Orange',hex:'#FF5738'},{ar:'رمادي',en:'Stone Grey',hex:'#85817D'},{ar:'زيتي',en:'Olive',hex:'#62664A'}]
const sizesByCat:Record<string,string[]>={tees:['S','M','L','XL'],hoodies:['S','M','L','XL'],shirts:['S','M','L','XL'],trousers:['30','32','34','36'],shoes:['40','41','42','43','44'],bags:['ONE SIZE']}
const photos=[
 ['photo-1521572163474-6864f9cf17ab','photo-1503342217505-b0a15ec3261c','photo-1529139574466-a303027c1d8b'],
 ['photo-1503342217505-b0a15ec3261c','photo-1521572163474-6864f9cf17ab'],
 ['photo-1529139574466-a303027c1d8b','photo-1521572163474-6864f9cf17ab'],
 ['photo-1556821840-3a63f95609a7','photo-1556821840-3a63f95609a7'],
 ['photo-1556821840-3a63f95609a7','photo-1529139574466-a303027c1d8b'],
 ['photo-1556821840-3a63f95609a7','photo-1503342217505-b0a15ec3261c'],
 ['photo-1598033129183-c4f50c736f10','photo-1596755389378-c31d21fd1273'],
 ['photo-1598033129183-c4f50c736f10','photo-1529139574466-a303027c1d8b'],
 ['photo-1596755389378-c31d21fd1273','photo-1598033129183-c4f50c736f10'],
 ['photo-151 trousers','photo-1506629905607-d9a9c1e5f9a1'],
 ['photo-1506629905607-d9a9c1e5f9a1','photo-151 trousers'],
 ['photo-1506629905607-d9a9c1e5f9a1','photo-1598033129183-c4f50c736f10'],
 ['photo-1542291026-7eec264c27ff','photo-1495555961986-6d4c1ecb7be3'],
 ['photo-1495555961986-6d4c1ecb7be3','photo-1542291026-7eec264c27ff'],
 ['photo-1553062407-98eeb64c6a62','photo-1584917865442-de89df76afd3'],
 ['photo-1584917865442-de89df76afd3','photo-1553062407-98eeb64c6a62'],
]
const imageIds=[
['photo-1521572163474-6864f9cf17ab','photo-1503342217505-b0a15ec3261c','photo-1529139574466-a303027c1d8b'],
['photo-1503342217505-b0a15ec3261c','photo-1521572163474-6864f9cf17ab'],
['photo-1529139574466-a303027c1d8b','photo-1521572163474-6864f9cf17ab'],
['photo-1556821840-3a63f95609a7','photo-1556821840-3a63f95609a7'],
['photo-1556821840-3a63f95609a7','photo-1529139574466-a303027c1d8b'],
['photo-1556821840-3a63f95609a7','photo-1503342217505-b0a15ec3261c'],
['photo-1598033129183-c4f50c736f10','photo-1596755389378-c31d21fd1273'],
['photo-1598033129183-c4f50c736f10','photo-1529139574466-a303027c1d8b'],
['photo-1596755389378-c31d21fd1273','photo-1598033129183-c4f50c736f10'],
['photo-1506629905607-d9a9c1e5f9a1','photo-1515886657613-9f3515b0c78f'],
['photo-1506629905607-d9a9c1e5f9a1','photo-1515886657613-9f3515b0c78f'],
['photo-1506629905607-d9a9c1e5f9a1','photo-1598033129183-c4f50c736f10'],
['photo-1542291026-7eec264c27ff','photo-1495555961986-6d4c1ecb7be3'],
['photo-1495555961986-6d4c1ecb7be3','photo-1542291026-7eec264c27ff'],
['photo-1553062407-98eeb64c6a62','photo-1584917865442-de89df76afd3'],
['photo-1584917865442-de89df76afd3','photo-1553062407-98eeb64c6a62'],
]
const colorsFor=(i:number)=>i%3===0?[0,1,2]:i%3===1?[0,3,4]:[1,0,4]
export const DEMO_PRODUCTS:Product[]=productsData.map((p,i)=>{
 const colorIndexes=colorsFor(i),sizes=sizesByCat[p.cat],variants:Product['variants']=[]
 sizes.forEach((size,si)=>colorIndexes.forEach((ci,co)=>{
  const color=colors[ci];variants.push({id:`demo-${i+1}-${si+1}-${co+1}`,sku:`DEMO-${String(i+1).padStart(2,'0')}-${size}-${ci}`,price_override:null,in_stock:((i+si+co)%7!==0),size:{id:(i+1)*100+si,label:size},color:{id:ci+1,name_ar:color.ar,name_en:color.en,hex:color.hex}})
 }))
 return {id:`demo-product-${i+1}`,slug:`demo-${p.en.toLowerCase().replace(/[^a-z0-9]+/g,'-')}`,name_ar:p.ar,name_en:p.en,description_ar:p.desc,description_en:p.desc,gender:p.gender as Product['gender'],base_price:p.price,compare_at_price:null,discount_percent:null,is_featured:i%5===0,created_at:new Date(Date.UTC(2026,0,16-i)).toISOString(),category:{slug:p.cat,name_ar:p.catAr,name_en:p.cat},variants,images:imageIds[i].map((photo,j)=>({id:`demo-image-${i+1}-${j+1}`,path:`https://images.unsplash.com/${photo}?auto=format&fit=crop&w=1000&q=85`,alt_ar:`${p.ar} — صورة ${j+1} (DEMO)`,is_primary:j===0,sort_order:j}))}
})
