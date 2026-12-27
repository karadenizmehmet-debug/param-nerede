// Harcama kaydı: APK'nın özel klasöründeki veri.json. Tarayıcı sürümünde kayıt yoktur.
import { APK } from './ortak.js';

// kategoriler: kullanıcının eklediği [{id:'o1', ad, renk}]
// kurallar: kullanıcının kategori düzeltmeleri {iş yeri anahtarı: kategori}
const BOS = () => ({ surum: 1, ekstreler: [], kurallar: {}, kategoriler: [], elden: [], sonYedek: null });
export let veri = BOS();
export let bozuk = false; // okunamayan kaydın üstüne yazma

function dogrula(v) {
  if (!v || v.surum !== 1 || !Array.isArray(v.ekstreler) ||
      !v.ekstreler.every(e => typeof e.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.tarih) && Array.isArray(e.islemler) &&
        e.islemler.every(i => Number.isInteger(i.tutar) && typeof i.isyeri === 'string'))) throw new Error('geçersiz kayıt');
  return { ...v, kurallar: v.kurallar && typeof v.kurallar === 'object' ? v.kurallar : {},
    kategoriler: (Array.isArray(v.kategoriler) ? v.kategoriler : []).filter(k => /^o\d+$/.test(k?.id) && typeof k.ad === 'string' && Number.isInteger(k.renk)),
    elden: (Array.isArray(v.elden) ? v.elden : []).filter(k => /^e\d+$/.test(k?.id) && typeof k.ad === 'string' && Number.isInteger(k.tutar) && k.tutar > 0
      && /^\d{4}-\d{2}-\d{2}$/.test(k.tarih) && Number.isInteger(k.adet) && k.adet >= 1 && k.adet <= 60)
      .map(({ zamlar, ...k }) => ({ ...k, ...(Array.isArray(zamlar) && { zamlar: zamlar.filter(z => Number.isInteger(z?.n) && z.n >= 1 && z.n < k.adet && Number.isInteger(z.tutar) && z.tutar > 0) }) })) };
}

export function yukle() {
  if (!APK) return;
  try {
    const s = APK.veriOku();
    veri = s ? dogrula(JSON.parse(s)) : BOS();
  } catch (h) {
    console.error(h);
    bozuk = true;
  }
}

function kaydet(yeni) {
  if (!APK || bozuk) return false;
  if (!APK.veriYaz(JSON.stringify(yeni))) return false;
  veri = yeni;
  return true;
}

export const ekstreId = e => [e.banka, e.kart, e.tarih].join('|');
// Kart numarası okunamasa da aynı banka, tarih ve borç aynı ekstredir.
export const kayitliMi = y => veri.ekstreler.some(e => e.banka === y.banka && e.tarih === y.tarih && (e.kart === y.kart || e.borc === y.borc));
// Kayıtlı ekstre ikinci kez eklenmez.
export const ekstreKaydet = e => !kayitliMi(e) && kaydet({
  ...veri, ekstreler: [...veri.ekstreler.filter(x => x.id !== e.id), e].sort((a, b) => a.tarih < b.tarih ? -1 : 1)
});
export const ekstreSil = id => kaydet({ ...veri, ekstreler: veri.ekstreler.filter(e => e.id !== id) });
export const kuralKaydet = (anahtar, kategori) => kaydet({ ...veri, kurallar: { ...veri.kurallar, [anahtar]: kategori } });
// ---- elden harcamalar (elden.js) ----
// id yoksa yeni kayıt. kural: {anahtar: kategori} birlikte yazılır.
export function eldenKaydet({ id, ...k }, kural) {
  const yeniId = id ?? 'e' + (1 + Math.max(0, ...veri.elden.map(x => Number(x.id.slice(1)))));
  return kaydet({ ...veri, elden: [...veri.elden.filter(x => x.id !== yeniId), { id: yeniId, ...k }], kurallar: { ...veri.kurallar, ...kural } });
}
export const eldenSil = id => kaydet({ ...veri, elden: veri.elden.filter(k => k.id !== id) });

// ---- kullanıcının kategorileri ----
export const RENK_SAYISI = 8;
// isyeri verilirse o iş yeri aynı anda yeni kategoriye bağlanır.
export function kategoriEkle(ad, isyeri) {
  const no = 1 + Math.max(0, ...veri.kategoriler.map(k => Number(k.id.slice(1))));
  const id = 'o' + no;
  return kaydet({ ...veri, kategoriler: [...veri.kategoriler, { id, ad, renk: (no - 1) % RENK_SAYISI }],
    kurallar: isyeri ? { ...veri.kurallar, [isyeri]: id } : veri.kurallar });
}
export const kategoriAdi = (id, ad) => kaydet({ ...veri, kategoriler: veri.kategoriler.map(k => k.id === id ? { ...k, ad } : k) });
// Silinen kategorideki iş yerleri kendi hazır kategorisine döner.
export const kategoriSil = id => kaydet({ ...veri, kategoriler: veri.kategoriler.filter(k => k.id !== id),
  kurallar: Object.fromEntries(Object.entries(veri.kurallar).filter(([, k]) => k !== id)) });

export const yedekAlindi = () => kaydet({ ...veri, sonYedek: new Date().toISOString().slice(0, 10) });

// ---- şifreli yedek: PBKDF2-SHA256 + AES-256-GCM ----
// Desenle kilitlenir. Desen sayısı az olduğundan deneme yanılmayı yavaşlatmak için tur sayısı yüksek.
const TUR = 2000000;
const b64 = b => btoa(Array.from(new Uint8Array(b), c => String.fromCharCode(c)).join(''));
const coz64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

async function anahtar(sifre, tuz, tur) {
  const ham = await crypto.subtle.importKey('raw', new TextEncoder().encode(sifre), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: tuz, iterations: tur }, ham,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function yedekle(desen) {
  const tuz = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const sifreli = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await anahtar('desen:' + desen, tuz, TUR),
    new TextEncoder().encode(JSON.stringify(veri)));
  return JSON.stringify({ uygulama: 'param-nerede', yedek: 1, kilit: 'desen', tur: TUR, tuz: b64(tuz), iv: b64(iv), veri: b64(sifreli) });
}

// v0.8 ve öncesinin yedekleri şifreyle kilitli.
export function yedekOku(metin) {
  const y = JSON.parse(metin);
  if (y.uygulama !== 'param-nerede' || y.yedek !== 1 || !(y.tur >= 100000 && y.tur <= 5000000)) throw new Error('yedek değil');
  return y;
}

export async function yedekCoz(y, giris) {
  const sifre = y.kilit === 'desen' ? 'desen:' + giris : giris;
  const acik = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: coz64(y.iv) }, await anahtar(sifre, coz64(y.tuz), y.tur), coz64(y.veri));
  return dogrula(JSON.parse(new TextDecoder().decode(acik)));
}

export function geriYukle(yeni) {
  bozuk = false; // kullanıcı bilerek değiştiriyor
  return kaydet(yeni);
}
