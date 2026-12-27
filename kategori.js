// İş yeri adından kategori. DOM'a dokunmaz. İlk eşleşen kural geçerlidir; kullanıcının düzeltmesi hepsinden önce gelir.
import { sadele } from './maske.js';

export const KATEGORILER = {
  market: 'Market', yemek: 'Yeme içme', fatura: 'Faturalar', abonelik: 'Abonelik ve dijital',
  alisveris: 'İnternet alışverişi', giyim: 'Giyim', ulasim: 'Ulaşım ve yakıt', saglik: 'Sağlık',
  egitim: 'Kitap ve eğitim', ev: 'Ev ve eşya', cocuk: 'Çocuk', sigorta: 'Sigorta',
  eglence: 'Eğlence ve gezi', banka: 'Banka, vergi, ücret', diger: 'Diğer'
};

const KURALLAR = [
  ['yemek', /yemek|uber eats|getiryemek|restoran|restaurant|lokanta|kebap|kebab|pide|doner|kofte|cafe|kafe|kahve|coffee|starbucks|burger|pizza|mcdonald|\bkfc\b|popeyes|firin|pastane|tatli|baklava|simit|bufe|sofra|kokorec|kokerec|hamburg|helva/],
  ['abonelik', /disney|netflix|spotify|youtube|\bprime|amazonprime|trendyol plus|hepsiburada premium|\bexxen|blutv|\bgain\b|mubi|tod tv|bein|apple\.com|itunes|google|openai|chatgpt|claude|anthropic|microsoft|xbox|playstation|steam|epic games|adobe|canva|icloud|dropbox|github|domain|hosting/],
  ['fatura', /elektrik|enerji|\bmepas|\bck\b|aydem|gediz|toroslar|baskent edas|enerya|dogalgaz|dogal gaz|\bgaz\b|igdas|koski|\biski\b|\baski\b|su idaresi|turkcell|vodafone|turk telekom|\bttnet|turknet|superonline|internet|millenicom|digiturk|d-smart|fatura/],
  ['sigorta', /sigorta|emeklilik|kasko|\baxa\b|allianz/],
  ['market', /migros|\bbim\b|\ba ?101\b|\bsok\b|carrefour|\bfile\b|market|macro|metro gross|gross|getir|bakkal|kasap|manav|sarkuteri|kuruyemis|tarim kredi|\bmjet\b|\b5m\b/],
  ['saglik', /eczane|hastane|\btip\b|medikal|medical|dis klinik|\bdis\b|optik|klinik|saglik|laborat/],
  ['ulasim', /petrol|\bopet\b|shell|\bbp\b|aytemiz|lukoil|akarya?kt|akaryakit|\btotal\b|\bpo\b|otopark|\bhgs\b|\bogs\b|taksi(?!t)|\buber\b|bitaksi|martı|marti|tcdd|otobus|turizm|pegasus|thy|turk hava|ajet|oto yikama|lastik|servis|muayene|tuvturk/],
  ['market', /\bgida\b/],
  ['egitim', /kitap|kitabe|kirtasiye|krtasiye|\bd ?& ?r\b|idefix|okul|kurs|udemy|egitim|yayin/],
  ['cocuk', /toys|toyz|oyuncak|\bbebe|bebek|ebebek|joker|cocuk/],
  ['giyim', /mango|\blcw|lc waikiki|waikiki|defacto|koton|zara|\bh ?& ?m\b|mavi\b|\bflo\b|deichmann|ayakkabi|giyim|boyner|colins|penti|adidas|nike|decathlon|tekstil|konfeksiyon|fenerium|kartal yuvasi|terzi|kuru temizleme/],
  ['ev', /ikea|koctas|bauhaus|mobilya|teknosa|media ?markt|bilgisayar|elektronik|arcelik|beko|vestel|karaca|english home|madame coco|nalbur|hirdavat|zuccaciye|tekzen/],
  ['alisveris', /trendyol|hepsibu|hepsipay|amazon|\bn11\b|ciceksepeti|temu|aliexpress|pazarama|\bpttavm|dolap|sahibinden|iyzico|paytr/],
  ['eglence', /sinema|cinema|biletix|passo|bilet|otel|hotel|booking|airbnb|tatil|muze|tiyatro|oyun|lunapark/],
  ['banka', /faiz|ucret|vergi|kkdf|bsmv|aidat|nakit avans|komisyon|\bgib\b|belediye|noter|\bmtv\b|ceza/]
];

// Şube/işlem numaraları ve noktalama ("X *Y" / "X Y") değişse de aynı iş yeri sayılsın.
export const anahtar = isyeri => sozler(isyeri, /[^\p{L}\p{N}]+/u);
const eskiAnahtar = isyeri => sozler(isyeri, /\s+/); // v0.17 ve öncesinde kaydedilen düzeltmeler
function sozler(isyeri, ayrac) {
  const s = sadele(isyeri).trim();
  return s.split(ayrac).filter(k => k && !/\d/.test(k)).join(' ') || s;
}

// ozel: kullanıcının eklediği kategoriler [{id, ad, renk}]
export function kategori(isyeri, duzeltmeler = {}, ozel = []) {
  const a = anahtar(isyeri), eski = eskiAnahtar(isyeri);
  const kural = [a, eski].find(x => Object.hasOwn(duzeltmeler, x)) ?? Object.keys(duzeltmeler).findLast(x => anahtar(x) === a);
  if (kural !== undefined) {
    const k = duzeltmeler[kural];
    if (Object.hasOwn(KATEGORILER, k) || ozel.some(o => o.id === k)) return k;
  }
  const s = sadele(isyeri);
  const k = KURALLAR.find(([, re]) => re.test(s));
  return k ? k[0] : 'diger';
}

// Listelerde birleştirme anahtarı: zincirlerin şubeleri tek iş yeri sayılır. ad: gösterilecek kısa ad (zincir değilse null).
const ZINCIRLER = [
  ['BİM', /^bim\b/], ['A101', /\ba ?101\b/], ['ŞOK', /^sok\b/], ['Migros', /migros|\bmjet\b|\b5m\b/], ['CarrefourSA', /carrefour/],
  ['Trendyol Yemek', /trendyol.*yemek/], ['Trendyol Plus', /trendyol plus/], ['Trendyol', /trendyol/], ['Hepsiburada', /hepsibu|hepsipay/], ['Getir', /^getir\b/],
  ['Pegasus', /pegasus|flypgs/], ['Türk Hava Yolları', /turk hava yol|\bthy\b/], ['AJet', /\bajet\b/],
  ['Claude', /\bclaude\b/], ['ChatGPT', /chatgpt/], ['YouTube', /youtube/]
];
export function isyeriGrubu(isyeri) {
  const s = sadele(isyeri).trim(), z = ZINCIRLER.find(([, re]) => re.test(s));
  return z ? { anahtar: 'zincir:' + z[0], ad: z[0] } : { anahtar: anahtar(isyeri), ad: null };
}
