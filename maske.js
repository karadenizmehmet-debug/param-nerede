// Kişisel bilgi bulma. DOM'a dokunmaz.

// Büyük/küçük harf ve Türkçe harf farkını yok sayar; karakter sayısı değişmez.
const HARF = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i' };
export const sadele = s => Array.from(s, c => {
  const k = c === 'İ' ? 'i' : c.toLowerCase();
  return HARF[k] || (k.length === 1 ? k : c);
}).join('');

const DESENLER = [
  /TR\s?[\d*]{2}(?:\s?[\d*]{4}){5}\s?[\d*]{2}/gi,                       // IBAN
  /(?<![\d*/])(?=[*xX• -]*\d)(?:[\d*xX•]{4}[ -]?){3}[\d*xX•]{4}(?![\d*])/g, // kart no (yıldızlı dahil)
  /(?<!\d)\d{4}\s?[*xX•]{2,}\s?\d{4}(?!\d)/g,                          // kart no (kısa yazım)
  /(?<!\d)(?:\+?90[ -]?)?\(?0?[2-5]\d{2}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}(?![\d.,])/g, // telefon
  /[^\s@|:;]+@[^\s@|:;]+\.[a-z]{2,}/gi,                                  // e-posta
  /(?<![\p{L}])[A-Z]\s?BLOK(?!\p{L})|(?<!\p{L})(?:(?:[İIi][Çç]\s?)?KAPI\s?)?NO\s?:\s?\d+(?:\s?\/\s?\d+)?(?!\d)/giu, // blok, kapı no
  /(?<![\d.,])\d{8,}(?![\d]|[.,]\d)/g                                    // TC no, müşteri no vb.
];

const kacir = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Satırdaki gizlenecek [başlangıç, bitiş) aralıkları.
export function araliklar(satir, kelimeler) {
  const sonuc = [];
  const tara = (metin, re) => {
    for (const m of metin.matchAll(re)) sonuc.push([m.index, m.index + m[0].length]);
  };
  for (const re of DESENLER) tara(satir, re);
  const sade = sadele(satir);
  for (const k of kelimeler) {
    const parcalar = sadele(k).trim().split(/\s+/).filter(Boolean);
    if (parcalar.join('').length < 2) continue;
    tara(sade, new RegExp(parcalar.map(kacir).join('\\s*'), 'g'));
  }
  return sonuc;
}
