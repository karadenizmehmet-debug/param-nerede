// İadeleri alışverişleriyle eşleştirir. DOM'a dokunmaz, kayda yazmaz; her çizimde yeniden hesaplanır.
// Bir iade birkaç alışverişi birden kapsayabilir (ör. iki bilet tek iade).
// Sonuç: aynı ekstreler; her satırda net (sayılacak tutar), alışverişte iadeTutar, iadede es ({tarih, tutar} | null).
import { isyeriGrubu } from './kategori.js';
import { sadele } from './maske.js';

const grup = i => i.banka + '|' + isyeriGrubu(i.isyeri).anahtar;
// Mağaza iadeyi biraz farklı adla yazabilir: ilk uzun sözcük ("ORNEK HAVA TAS." / "ORNEK.COM").
// Ad yalnız benziyorsa tutar birebir tutmalı.
const ilkSoz = i => sadele(i.isyeri).split(/[^a-z0-9]+/).find(s => s.length >= 4 && !/^(iyzico|paytr|www)$/.test(s));
const benzer = (g, r) => g.banka === r.banka && !!g.soz && g.soz === ilkSoz(r);

export function esle(ekstreler) {
  const sonuc = ekstreler.map(e => ({ ...e, islemler: e.islemler.map(i => ({ ...i, banka: e.banka, net: i.say && i.tutar > 0 ? i.tutar : 0, iadeTutar: 0 })) }));
  const satirlar = sonuc.flatMap(e => e.islemler).filter(i => i.say);

  // Alışveriş = tek satır veya aynı alışverişin yüklü taksitleri.
  const gruplar = new Map();
  satirlar.filter(i => i.tutar > 0).forEach((i, n) => {
    const isyeri = grup(i);
    const k = i.taksit ? [isyeri, i.tarih, i.taksit[1], i.tamTutar].join('|') : 'tek' + n;
    if (!gruplar.has(k)) gruplar.set(k, { isyeri, banka: i.banka, soz: ilkSoz(i), tarih: i.tarih, tam: i.tamTutar, satirlar: [] });
    gruplar.get(k).satirlar.push(i);
  });
  const alisverisler = [...gruplar.values()];
  const kalan = g => g.satirlar.reduce((t, i) => t + i.net, 0);

  for (const r of satirlar.filter(i => i.tur === 'iade').sort((a, b) => a.tarih < b.tarih ? -1 : 1)) {
    const tutar = -r.tutar;
    const ayniTaksit = i => r.taksit && i.taksit && i.taksit[0] === r.taksit[0] && i.taksit[1] === r.taksit[1];
    const adaylar = alisverisler.filter(g => (g.isyeri === grup(r) || benzer(g, r)) && g.tarih <= r.tarih && kalan(g) > 0)
      .sort((a, b) => (b.isyeri === grup(r)) - (a.isyeri === grup(r)) || (a.tarih < b.tarih ? 1 : -1)); // aynı ad, sonra iadeye en yakın alışveriş
    const ayni = adaylar.filter(a => a.isyeri === grup(r));
    const g = adaylar.find(g => g.satirlar.some(i => i.net === tutar && (!r.taksit || ayniTaksit(i))))
      || adaylar.find(g => kalan(g) === tutar || g.tam === tutar)
      || ayni.find(g => g.satirlar.some(i => ayniTaksit(i) && i.net >= tutar))
      || ayni.find(g => kalan(g) >= tutar)
      || ayni.find(g => g.tam >= tutar); // taksitlerin bir kısmı henüz yüklü değil
    // Tek alışveriş yetmiyorsa: toplamı tam tutan alışverişler, yoksa en yakınlardan başlayarak.
    const secilen = g ? [g] : tamTutan(ayni, kalan, tutar) ?? (ayni.reduce((t, a) => t + kalan(a), 0) >= tutar ? yeterince(ayni, kalan, tutar) : []);
    r.es = secilen.length ? { tarih: secilen[0].tarih, tutar: secilen.reduce((t, a) => t + (a.tam ?? a.satirlar.reduce((x, i) => x + i.tutar, 0)), 0), adet: secilen.length } : null;
    let dus = tutar;
    for (const a of secilen) {
      for (const i of [...a.satirlar].sort((x, y) => ayniTaksit(y) - ayniTaksit(x) || (x.taksit?.[0] ?? 0) - (y.taksit?.[0] ?? 0))) {
        const x = Math.min(dus, i.net);
        i.net -= x;
        i.iadeTutar += x;
        dus -= x;
      }
    }
  }
  return sonuc;
}

// Toplamı tam iade tutarı eden 2-4 alışveriş (en çok 20 aday denenir).
function tamTutan(adaylar, kalan, tutar) {
  const l = adaylar.slice(0, 20);
  const ara = (bas, eksik, secim) => {
    if (eksik === 0) return secim.length > 1 ? secim : null;
    if (eksik < 0 || secim.length === 4) return null;
    for (let n = bas; n < l.length; n++) {
      const s = ara(n + 1, eksik - kalan(l[n]), [...secim, l[n]]);
      if (s) return s;
    }
    return null;
  };
  return ara(0, tutar, []);
}

function yeterince(adaylar, kalan, tutar) {
  const s = [];
  for (const a of adaylar) {
    if (tutar <= 0) break;
    s.push(a);
    tutar -= kalan(a);
  }
  return s;
}
