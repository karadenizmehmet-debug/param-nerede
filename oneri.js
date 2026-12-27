// Harcama önerileri: yalnız telefondaki kayıtlardan, sabit kurallarla hesaplanır. DOM'a dokunmaz.
// aylar: eskiden yeniye [{ay, islemler}] (net > 0 olanlar), kat: harcama -> kategori kodu. Tutarlar kuruş.
import { isyeriGrubu } from './kategori.js';
import { sadele } from './maske.js';

const KISILABILIR = ['yemek', 'alisveris', 'giyim', 'eglence', 'abonelik'];
const DUZENLI = ['fatura', 'abonelik', 'banka', 'sigorta', 'egitim'];
const KUCUK = 25000; // 250 TL ve altı

const tl = k => Math.round(k / 100).toLocaleString('tr-TR') + ' TL';
const topla = l => l.reduce((t, i) => t + i.net, 0);

export function oneriler(aylar, kat) {
  const n = aylar.length, hepsi = aylar.flatMap(a => a.islemler), ort = topla(hepsi) / n;
  const son = aylar.at(-1), onceki = aylar.slice(0, -1), liste = [];
  const kisilabilir = topla(hepsi.filter(i => KISILABILIR.includes(kat(i)))) / n;
  const ekle = (tur, k, baslik, metin, tasarruf = 0) => liste.push({ tur, k, baslik, metin, tasarruf });
  const katta = k => hepsi.filter(i => kat(i) === k);

  // Yeme içme: haftada bir eksik
  const yemek = katta('yemek'), kez = yemek.length / n;
  if (kez >= 4) ekle('yemek', 'yemek', 'Dışarıda yemeği haftada bir azalt',
    `Ayda ${Math.round(kez)} kez, her seferinde ortalama ${tl(topla(yemek) / yemek.length)} harcıyorsun.`, topla(yemek) / yemek.length * 4);

  // İnternet alışverişi: beşte biri
  const net = katta('alisveris'), netAy = topla(net) / n;
  if (net.length / n >= 2 && netAy >= 100000) ekle('alisveris', 'alisveris', 'Sepeti bir gün beklet',
    `İnternetten ayda ortalama ${tl(netAy)} harcıyorsun. Ertesi gün hâlâ gerekiyorsa al. Beşte birinden vazgeçsen:`, netAy / 5);

  // Son ayda belirgin artan kategoriler
  if (n >= 2) {
    const artan = [...new Set(son.islemler.map(kat))].map(k => {
      const sonTutar = topla(son.islemler.filter(i => kat(i) === k)), eski = topla(onceki.flatMap(a => a.islemler).filter(i => kat(i) === k)) / (n - 1);
      return { k, sonTutar, eski, fark: sonTutar - eski };
    }).filter(x => x.fark >= 50000 && x.fark >= x.eski * .2).sort((x, y) => y.fark - x.fark).slice(0, 2);
    for (const x of artan) {
      const yer = enCok(son.islemler.filter(i => kat(i) === x.k));
      ekle('artis', x.k, null, `Son ayda ${tl(x.sonTutar)}, önceki ${x.eski ? `ayların ortalaması ${tl(x.eski)}` : 'aylarda hiç yok'}. Son ayda en çok ${yer.ad}: ${tl(yer.tutar)}.`);
    }
  }

  // Abonelikler: son ayda ödenenler
  const abone = gruplar(son.islemler.filter(i => kat(i) === 'abonelik'));
  if (abone.length >= 2) {
    const t = abone.reduce((s, y) => s + y.tutar, 0);
    ekle('abonelik', 'abonelik', 'Kullanmadığın aboneliği kapat',
      `Son ayda ${abone.length} yere ${tl(t)} ödedin, bu bir yılda ${tl(t * 12)} eder. ${abone.slice(0, 4).map(y => `${y.ad} ${tl(y.tutar)}`).join(', ')}${abone.length > 4 ? ' ve diğerleri' : ''}.`);
  }

  // Zamlanan fatura ve abonelik
  if (n >= 3) {
    const zam = gruplar(son.islemler.filter(i => ['fatura', 'abonelik'].includes(kat(i)))).map(y => {
      const eski = onceki.map(a => topla(a.islemler.filter(i => isyeriGrubu(i.isyeri).anahtar === y.anahtar))).filter(Boolean);
      return { ...y, ay: eski.length, eski: eski.reduce((t, x) => t + x, 0) / (eski.length || 1) };
    }).filter(y => y.ay >= 2 && y.tutar - y.eski >= 10000 && y.tutar >= y.eski * 1.25).sort((x, y) => (y.tutar - y.eski) - (x.tutar - x.eski))[0];
    if (zam) ekle('zam', kat(zam.ilk), `${zam.ad} arttı`,
      `Son ayda ${tl(zam.tutar)}, önceden ortalama ${tl(zam.eski)}. Mevsimlik değilse tarifene bak, kampanyan bitmiş olabilir.`);
  }

  // Sık market
  const market = katta('market'), marketKez = market.length / n;
  if (marketKez >= 12) ekle('market', 'market', 'Markete daha seyrek, listeyle git',
    `Ayda ${Math.round(marketKez)} kez gidiyor, her seferinde ortalama ${tl(topla(market) / market.length)} harcıyorsun. Az gidince plansız alınanlar azalır.`);

  // Küçük harcamaların toplamı
  const kucuk = hepsi.filter(i => i.net <= KUCUK && !i.taksit && !DUZENLI.includes(kat(i)));
  if (kucuk.length / n >= 8 && topla(kucuk) / n >= 100000) ekle('kucuk', 'hepsi', 'Küçük harcamalar birikiyor',
    `${tl(KUCUK)} ve altındaki harcamalar ayda ${Math.round(kucuk.length / n)} kez, toplam ${tl(topla(kucuk) / n)}.`);

  // Taksit yükü
  const taksit = topla(son.islemler.filter(i => i.taksit)), sonToplam = topla(son.islemler);
  if (taksit >= sonToplam * .25 && taksit >= 100000) ekle('taksit', 'hepsi', 'Yeni taksite girmeden bekle',
    `Son aydaki harcamanın %${Math.round(taksit / sonToplam * 100)}’i taksit: ${tl(taksit)}.`);

  // Faiz ve kart ücreti
  const faiz = topla(hepsi.filter(i => /\bfaiz|gecikme|nakit avans|kart aidat|yillik kart|uyelik ucreti/.test(sadele(i.isyeri))));
  if (faiz > 0) ekle('faiz', 'banka', 'Faiz ve kart ücreti ödemişsin',
    `Son ${n} ayda ${tl(faiz)}. Borcun tamamını son ödeme gününden önce öde, kart ücretinin iadesini bankadan iste.`);

  liste.sort((x, y) => y.tasarruf - x.tasarruf); // eşitlerde yazılış sırası kalır
  return { ay: son.ay, n, ort, kisilabilir, liste };
}

function gruplar(l) {
  const m = new Map();
  for (const i of l) {
    const g = isyeriGrubu(i.isyeri), y = m.get(g.anahtar) ?? { anahtar: g.anahtar, ad: g.ad ?? i.isyeri, tutar: 0, ilk: i };
    y.tutar += i.net;
    m.set(g.anahtar, y);
  }
  return [...m.values()].sort((x, y) => y.tutar - x.tutar);
}
const enCok = l => gruplar(l)[0];
