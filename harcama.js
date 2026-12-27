// Harcama ekranı: ekstre önizleme, aylık liste, yedek.
import { $, APK, base64, bildir } from './ortak.js';
import * as v from './veri.js';
import { KATEGORILER, anahtar, isyeriGrubu, kategori } from './kategori.js';
import { DONEMLER, aralik, donemAdi, kaydir, komsu } from './donem.js';
import { ikon } from './ikon.js';
import { desenSor } from './desen.js';
import { oneriler } from './oneri.js';
import { esle } from './iade.js';
import { EN_COK_AY, donemAyi, eldenAylar, odemeGunu, odemeTutari, toplamTutar, tutarOku } from './elden.js';
import { sadele } from './maske.js';

const para = k => (k / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
const gun = t => t.split('-').reverse().join('.');
// Liste için kısa tarih: "15 Kas"; yıl yalnız bakılan yıldan farklıysa yazılır.
const kisaGun = (t, yil) => new Date(t + 'T12:00:00').toLocaleDateString('tr-TR',
  { day: 'numeric', month: 'short', ...(t.startsWith(yil) ? {} : { year: 'numeric' }) });
// Büyük tutar: kuruş kısmı küçük yazılır.
const buyukPara = k => {
  const [tam, kr] = para(k).split(',');
  return [tam, el('small', '', ',' + kr)];
};
const ayAdi = a => new Date(a + '-15T12:00:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
const katBul = i => kategori(i.isyeri, v.veri.kurallar, v.veri.kategoriler);
const ozelKat = k => v.veri.kategoriler.find(o => o.id === k);
const katAd = k => KATEGORILER[k] ?? ozelKat(k)?.ad;
const katSinif = k => 'k-' + (ozelKat(k) ? 'ozel' + ozelKat(k).renk : k);
const topla = l => l.filter(i => i.say).reduce((t, i) => t + i.tutar, 0);

function el(etiket, sinif, metin) {
  const e = document.createElement(etiket);
  if (sinif) e.className = sinif;
  if (metin !== undefined) e.textContent = metin;
  return e;
}

// Kategori seçici: düzeltme aynı iş yerinin bütün harcamalarına uygulanır ve hatırlanır.
function katSecici(i) {
  const s = el('select', 'kat');
  s.setAttribute('aria-label', `${i.isyeri} kategorisi`);
  for (const [k, ad] of Object.entries(KATEGORILER)) s.append(new Option(ad, k));
  for (const o of v.veri.kategoriler) s.append(new Option(o.ad, o.id));
  s.append(new Option('+ Yeni kategori…', '+'));
  s.value = katBul(i);
  s.onchange = async () => {
    let k = s.value, ad = katAd(k), oldu;
    if (k === '+') {
      s.value = katBul(i);
      ad = await adSor('Yeni kategori');
      if (!ad) return;
      oldu = v.kategoriEkle(ad, anahtar(i.isyeri));
    } else oldu = v.kuralKaydet(anahtar(i.isyeri), k);
    bildir(oldu ? `${i.isyeri} artık hep: ${ad}` : 'Kaydedilemedi');
    ciz();
  };
  return s;
}

// Kategori adı penceresi; vazgeçilirse null.
function adSor(baslik, eski = '') {
  const p = $('adPencere');
  $('adBaslik').textContent = baslik;
  $('adGir').value = eski;
  $('adHata').textContent = '';
  p.showModal();
  $('adGir').select();
  return new Promise(coz => {
    const bitir = s => { p.onclose = null; p.close(); coz(s); };
    p.onclose = () => coz(null); // geri tuşu
    $('adVazgec').onclick = () => bitir(null);
    $('adForm').onsubmit = e => {
      e.preventDefault();
      const ad = $('adGir').value.replace(/\s+/g, ' ').trim();
      const ayni = [...Object.values(KATEGORILER), ...v.veri.kategoriler.map(k => k.ad)].some(a => a !== eski && sadele(a) === sadele(ad));
      if (!ad) $('adHata').textContent = 'Bir ad yaz.';
      else if (ayni) $('adHata').textContent = 'Bu adda bir kategori zaten var.';
      else bitir(ad);
    };
  });
}

function satir(i, yil, kutu) {
  const s = el(kutu ? 'label' : 'div', 'islem' + (i.say ? '' : ' sayilmaz'));
  if (kutu) s.append(kutu);
  const orta = el('span', 'orta');
  orta.append(el('b', '', i.isyeri), el('small', '', [kisaGun(i.tarih, yil), i.banka, i.yer].filter(Boolean).join(', ')));
  const etiket = [i.taksit && `${i.taksit[0]}/${i.taksit[1]} taksit`, i.tur === 'iade' && 'İade', i.tur === 'odeme' && 'Kart ödemesi'].filter(Boolean);
  if (i.not) etiket.push(i.not);
  if (etiket.length) orta.append(...etiket.map(e => el('span', 'etiket', e)));
  const sag = el('span', 'sagda');
  sag.append(el('span', 'tutar' + (i.tutar < 0 ? ' eksi' : ''), para(i.tutar)));
  if (i.tur === 'harcama' || kutu && i.tur === 'iade') sag.append(kutu ? el('small', '', katAd(katBul(i))) : katSecici(i));
  s.append(orta, sag);
  return s;
}

// ---- önizleme ----
let taslak = null, bitti = null;

export const kayitliMi = e => v.kayitliMi(e);

export function onizle(ekstre, kapaninca) {
  bitti = kapaninca;
  taslak = { ...ekstre, id: v.ekstreId(ekstre), islemler: ekstre.islemler.map(i => ({ ...i, say: i.tur !== 'odeme' })) };
  $('onBaslik').textContent = `${taslak.banka}, ${gun(taslak.tarih)} ekstresi`;
  const sorun = taslak.fark !== 0 || taslak.okunamayan.length;
  $('onDenetim').className = sorun ? 'uyari' : 'tamam';
  $('onDenetim').replaceChildren(ikon(sorun ? 'uyari' : 'tamam'), el('span', '', !sorun
    ? `${taslak.islemler.length} satır okundu, toplam ekstre borcuyla (${para(taslak.borc)}) aynı.`
    : taslak.fark === null ? 'Ekstre toplamı bulunamadı, satırları ekstreyle karşılaştır.'
      : `Eksik veya yanlış satır olabilir. Fark: ${para(taslak.fark)}.` + (taslak.okunamayan.length ? ` Okunamayan: ${taslak.okunamayan.join(' | ')}` : '')));
  const toplam = () => { $('onToplam').textContent = para(topla(taslak.islemler)); };
  $('onListe').replaceChildren(...taslak.islemler.map(i => {
    const k = Object.assign(el('input'), { type: 'checkbox', checked: i.say });
    const s = satir(i, taslak.tarih.slice(0, 4), k);
    k.onchange = () => { i.say = k.checked; s.classList.toggle('sayilmaz', !i.say); toplam(); };
    return s;
  }));
  toplam();
}

$('onKaydet').onclick = () => {
  const { fark, okunamayan, ...kayit } = taslak;
  if (v.kayitliMi(kayit)) return bildir('Bu ekstre zaten ekli');
  if (!v.ekstreKaydet(kayit)) return bildir('Kaydedilemedi');
  ay = kayit.tarih.slice(0, 7);
  acik = null;
  bildir('Kaydedildi');
  kapat();
};
$('onVazgec').onclick = () => kapat();
function kapat() {
  taslak = null;
  ciz();
  bitti();
}

// ---- dönem özeti ----
let ay = null;       // dönemin bittiği ay
let acik = null;     // 'iade' ise iadeler listesi açık
let yeniAcildi = false; // açılma hareketi yalnız dokununca oynasın
let donem = '1';
let ortalamaMi = false; // birden çok aylık dönemde tutarlar aylık ortalama gösterilir
try { ortalamaMi = localStorage.getItem('pn_ortalama') === '1'; } catch { /* yok */ }
try { const d = localStorage.getItem('pn_donem'); if (Object.hasOwn(DONEMLER, d)) donem = d; } catch { /* yok */ }

for (const [k, ad] of Object.entries(DONEMLER)) {
  const b = el('button', '', ad);
  b.dataset.donem = k;
  b.onclick = () => {
    donem = k;
    try { localStorage.setItem('pn_donem', k); } catch { /* yok */ }
    ciz();
  };
  $('donemler').append(b);
}

for (const [id, deger] of [['gorToplam', false], ['gorOrtalama', true]]) {
  $(id).onclick = () => {
    ortalamaMi = deger;
    try { localStorage.setItem('pn_ortalama', deger ? '1' : '0'); } catch { /* yok */ }
    ciz();
  };
}

// Sıralama iki ekranda ortaktır ve hatırlanır.
const SIRALAR = { varsayilan: 'Varsayılan', tutar: 'Yüksekten düşüğe', ad: 'Alfabetik' };
let sira = 'varsayilan';
try { const s = localStorage.getItem('pn_sira'); if (Object.hasOwn(SIRALAR, s)) sira = s; } catch { /* yok */ }
const sirala = (l, ad, tutar) => sira === 'tutar' ? [...l].sort((x, y) => tutar(y) - tutar(x))
  : sira === 'ad' ? [...l].sort((x, y) => ad(x).localeCompare(ad(y), 'tr')) : l;
const siraSecenek = document.querySelectorAll('.sirala select');
for (const s of siraSecenek) {
  s.append(...Object.entries(SIRALAR).map(([k, ad]) => new Option(ad, k)));
  s.value = sira;
  s.onchange = () => {
    sira = s.value;
    for (const x of siraSecenek) x.value = sira;
    try { localStorage.setItem('pn_sira', sira); } catch { /* yok */ }
    ciz();
  };
}

const aylar = () => [...new Set(v.veri.ekstreler.map(e => e.tarih.slice(0, 7)))].sort();
const yeniden = (x, y) => x.tarih < y.tarih ? 1 : x.tarih > y.tarih ? -1 : 0;

const bugun = () => new Date().toLocaleDateString('sv-SE'); // yerel YYYY-MM-DD
const kesimler = () => v.veri.ekstreler.map(e => e.tarih);

export function ciz() {
  $('bozuk').hidden = !v.bozuk;
  $('yalnizApk').hidden = !!APK;
  $('yedekKutu').hidden = !APK;
  const tam = aylar(); // ekstresi yüklü aylar
  const elden = eldenAylar(v.veri.elden, kesimler(), bugun());
  const a = [...new Set([...tam, ...elden.map(e => e.tarih)])].sort();
  $('eldenKutu').hidden = !APK;
  eldenCiz();
  $('katKutu').hidden = $('kutular').hidden = $('kutularAd').hidden = !APK;
  $('yuklu').hidden = !tam.length;
  $('satirKutu').hidden = !a.length;
  kategorilerCiz();
  $('bosKayit').hidden = !APK || a.length > 0;
  $('aylik').hidden = !a.length;
  const google = Number(APK?.googleYedek?.() || 0);
  const gecen = (Date.now() - Math.max(google, Date.parse(v.veri.sonYedek) || 0)) / 864e5;
  $('yedekHatirlat').hidden = !a.length || gecen <= 30;
  $('googleDurum').textContent = google
    ? `Son yedek: ${new Date(google).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`
    : 'Henüz alınmadı. Telefon şarjda, Wi-Fi’da ve kullanılmıyorken kendiliğinden alınır.';
  $('yedekDurum').textContent = v.veri.sonYedek ? `Son dosya: ${gun(v.veri.sonYedek)}` : 'Henüz dosya alınmadı.';
  if (!a.length) return;
  if (!a.includes(ay)) ay = tam.at(-1) ?? a.at(-1);

  for (const b of $('donemler').children) {
    b.classList.toggle('secili', b.dataset.donem === donem);
    b.setAttribute('aria-pressed', b.dataset.donem === donem);
  }
  for (const [id, yon] of [['ayGeri', -1], ['ayIleri', 1]]) {
    const hedef = komsu(a, ay, donem, yon);
    $(id).style.visibility = donem === 'tum' ? 'hidden' : ''; // yer tutsun, satır oynamasın
    $(id).disabled = !hedef;
    $(id).onclick = () => { ay = hedef; ciz(); };
  }
  const [bas, son] = aralik(ay, donem);
  $('ayAd').textContent = donem === 'tum' ? 'Tüm zamanlar' : 
    tam.length ? donemAdi(kesimler(), bas, son) : bas === son ? ayAdi(bas) : `${ayAdi(bas)} – ${ayAdi(son)}`;

  // Birden çok banka varsa satırda banka adı görünür.
  const cokBanka = new Set(v.veri.ekstreler.map(e => e.banka)).size > 1;
  const hepsi = esle(v.veri.ekstreler); // kart ekstreleri; elden olanlar aşağıda eklenir
  if (!cokBanka) hepsi.forEach(e => e.islemler.forEach(i => { i.banka = ''; }));
  const kartlar = [...hepsi];
  hepsi.push(...elden);
  const ekstreler = hepsi.filter(e => e.tarih.slice(0, 7) >= bas && e.tarih.slice(0, 7) <= son);
  // Ortalama yalnız ekstresi yüklü aylardan hesaplanır: bitmemiş ay ortalamayı düşürmesin. Hiç ekstre yoksa hepsi sayılır.
  const ortAylar = tam.length ? tam : a;
  const ort = donem !== '1' && ortalamaMi && ortAylar.some(x => x >= bas && x <= son);
  const ortIcinde = e => ortAylar.includes(e.tarih.slice(0, 7));
  const islemler = ekstreler.filter(e => !ort || ortIcinde(e)).flatMap(e => e.islemler);
  const harcamalar = islemler.filter(i => i.net > 0);
  const toplam = netTopla(harcamalar);
  const dolu = (ort ? ortAylar : a).filter(x => x >= bas && x <= son).length;
  for (const [id, deger] of [['gorToplam', false], ['gorOrtalama', true]]) {
    $(id).disabled = donem === '1';
    $(id).classList.toggle('secili', ort === deger);
    $(id).setAttribute('aria-pressed', ort === deger);
  }
  $('ayToplam').replaceChildren(...buyukPara(Math.round(toplam / (ort ? dolu : 1))));
  $('ortalama').textContent = ort ? `Toplam ${para(toplam)}, ${dolu} aya bölündü`
    : (donem === '1' ? '' : `${dolu} ayın toplamı, `) + `${harcamalar.length} harcama`
      + (donem === '1' && bankaDurumu(ay) ? ` (${bankaDurumu(ay)})` : '');
  // Kıyas tek ayda ve ortalama görünümünde anlamlıdır; tek ay yüklüyse kıyaslanacak şey yoktur.
  const genel = netTopla(hepsi.filter(ortIcinde).flatMap(e => e.islemler)) / ortAylar.length;
  const kiyasla = ortAylar.length > 1 && donem !== 'tum' && (donem === '1' ? ortAylar.includes(ay) : ort);
  const k = kiyasla && kiyas(toplam / (ort ? dolu : 1), genel);
  $('kiyas').className = k ? k.sinif : '';
  $('kiyas').replaceChildren(...(k ? [...(k.sinif ? [k.kisa[0]] : []), `${k.uzun.replace('Ortalamadan ', '').replace(/\.$/, '')}, ortalama ${tamPara(genel)}`]
    : [donem === '1' && !ortAylar.includes(ay) ? 'Bu dönemin ekstresi henüz yüklü değil' : donem === '1' ? 'Kıyas için başka ayların ekstresini de ekle' : `Tüm zamanların aylık ortalaması ${tamPara(genel)}`]));
  durum = { hepsi, a, ortAylar, bas, son };
  if (ayrinti) ayrintiCiz();
  if (tam.length) yukluCiz(tam);
  ozetCiz(hepsi, islemler, dolu, ort, kiyasla ? ortAylar.length : 0, ortIcinde);
  $('ayListe').replaceChildren(...ekstreler.filter(e => kartlar.includes(e)).reverse().flatMap(e => {
    const baslik = el('div', 'ekstreBas');
    const bilgi = el('span', 'orta');
    bilgi.append(el('b', '', `${e.banka}, ${gun(e.tarih)}`),
      el('small', '', `Borç ${para(e.borc)}` + (e.sonOdeme ? `, son ödeme ${gun(e.sonOdeme)}` : '')));
    baslik.append(bilgi);
    const sil = el('button', 'simgeli');
    sil.append(ikon('sil'));
    sil.setAttribute('aria-label', `${e.banka} ${gun(e.tarih)} ekstresini sil`);
    sil.onclick = () => {
      if (!confirm(`${e.banka} ${gun(e.tarih)} ekstresi silinsin mi?`)) return;
      if (!v.ekstreSil(e.id)) bildir('Silinemedi');
      ciz();
    };
    baslik.append(sil);
    return [baslik, ...[...e.islemler].sort(yeniden).map(i => satir(i, ay.slice(0, 4)))];
  }));
}

function dugme(simge, etiket, is) {
  const b = el('button', 'simgeli');
  b.append(ikon(simge));
  b.setAttribute('aria-label', etiket);
  b.onclick = is;
  return b;
}

// ---- elden harcamalar ----
function eldenCiz() {
  const g = bugun();
  $('eldenListe').replaceChildren(...[...v.veri.elden].sort(yeniden).map(k => {
    const s = el('div', 'islem'), orta = el('span', 'orta');
    const odenen = Array.from({ length: k.adet }, (_, n) => odemeGunu(k.tarih, n)).filter(t => t <= g).length;
    orta.append(el('b', '', k.ad), el('small', '', k.adet === 1 ? `${para(k.tutar)}, ${gun(k.tarih)}`
      : `Ayda ${para(odemeTutari(k, Math.min(odenen, k.adet - 1)))}, ${odenen}/${k.adet} ödendi` + (odenen < k.adet ? `, sıradaki ${gun(odemeGunu(k.tarih, odenen))}` : ', bitti')));
    s.append(orta, dugme('kalem', `${k.ad} kaydını güncelle`, () => eldenSor(k)), dugme('sil', `${k.ad} kaydını sil`, () => {
      if (!confirm(`${k.ad} silinsin mi?` + (k.adet > 1 ? ' Eklenen bütün aylardan kalkar.' : ''))) return;
      if (!v.eldenSil(k.id)) bildir('Silinemedi');
      ciz();
    }));
    return s;
  }));
}

export function eldenSor(eski) {
  const p = $('eldenPencere'), ad = $('eldenAd'), kat = $('eldenKat');
  $('eldenBaslik').textContent = eski ? 'Güncelle' : 'Elden harcama ekle';
  ad.value = eski?.ad ?? '';
  $('eldenTutar').value = eski ? (eski.tutar / 100).toLocaleString('tr-TR', { minimumFractionDigits: eski.tutar % 100 ? 2 : 0 }) : '';
  $('eldenTarih').value = eski?.tarih ?? bugun();
  $('eldenAy').value = eski && eski.adet > 1 ? eski.adet : 9;
  $('eldenHata').textContent = '';
  kat.replaceChildren(...Object.entries(KATEGORILER).map(([k, a]) => new Option(a, k)), ...v.veri.kategoriler.map(o => new Option(o.ad, o.id)));
  let elle = false; // kategoriyi kullanıcı seçtiyse ada göre değiştirme
  const katTahmin = () => { if (!elle) kat.value = katBul({ isyeri: ad.value }); };
  katTahmin();
  kat.onchange = () => { elle = true; };
  let aylik = !!eski && eski.adet > 1;
  // Güncellemede ay sayısı yerine son ödeme seçilir: erken bitirmek veya uzatmak için.
  const devam = aylik;
  const gunYaz = (n, ay = 'long') => new Date(odemeGunu($('eldenTarih').value || eski.tarih, n) + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: ay, year: 'numeric' });
  const secenekler = (s, ilk, son, deger, yaz) => {
    s.replaceChildren(...Array.from({ length: son - ilk + 1 }, (_, i) => new Option(yaz(ilk + i), ilk + i)));
    s.value = Math.min(Math.max(deger, ilk), son);
  };
  const ayOku = () => devam ? Number($('eldenSon').value) : Number($('eldenAy').value);
  let zamlar = (eski?.zamlar ?? []).map(z => ({ n: z.n, yazi: (z.tutar / 100).toLocaleString('tr-TR') }));
  // Son ödemeden sonrasına düşen değişiklik yok sayılır; geçmişe kaydırılmaz.
  const gecerli = () => zamlar.filter(z => z.n < ayOku());
  const zamCiz = () => $('eldenZamlar').replaceChildren(...gecerli().map(z => {
    const s = el('div', 'zam'), sec = el('select'), t = el('input');
    secenekler(sec, 1, ayOku() - 1, z.n, n => gunYaz(n, 'short'));
    sec.setAttribute('aria-label', 'Hangi ödemeden itibaren');
    sec.onchange = () => { z.n = Number(sec.value); yenile(); };
    Object.assign(t, { type: 'text', inputMode: 'decimal', autocomplete: 'off', value: z.yazi, placeholder: 'Yeni tutar' });
    t.setAttribute('aria-label', 'Yeni aylık tutar');
    t.oninput = () => { z.yazi = t.value; yenile(); };
    s.append(sec, t, dugme('sil', 'Fiyat değişikliğini sil', () => { zamlar = zamlar.filter(x => x !== z); zamCiz(); yenile(); }));
    s.lastChild.type = 'button';
    return s;
  }));
  const sonCiz = () => { if (devam) secenekler($('eldenSon'), 1, EN_COK_AY, Number($('eldenSon').value) || eski.adet, n => `${gunYaz(n - 1)} (${n}. ödeme)`); };
  $('eldenSon').replaceChildren();
  sonCiz();
  zamCiz();
  $('eldenSon').onchange = () => { zamCiz(); yenile(); };
  $('eldenZam').onclick = () => {
    // Varsayılan: sıradaki ödeme.
    const odenen = Array.from({ length: ayOku() }, (_, n) => odemeGunu($('eldenTarih').value, n)).filter(t => t <= bugun()).length;
    zamlar.push({ n: Math.max(1, Math.min(odenen, ayOku() - 1)), yazi: '' });
    zamCiz();
    yenile();
    $('eldenZamlar').lastChild.querySelector('input').focus();
  };
  const yenile = () => {
    for (const [id, d] of [['eldenTek', false], ['eldenAylik', true]]) {
      $(id).classList.toggle('secili', aylik === d);
      $(id).setAttribute('aria-pressed', aylik === d);
    }
    $('eldenTekrar').hidden = devam;
    $('eldenAyKutu').hidden = !aylik || devam;
    $('eldenSonKutu').hidden = !devam;
    $('eldenZam').hidden = !devam || ayOku() < 2;
    $('eldenZamYazi').hidden = !gecerli().length || !devam;
    $('eldenTarihYazi').textContent = aylik ? 'İlk ödeme günü' : 'Tarih';
    $('eldenTutarYazi').textContent = devam ? 'Başlangıçtaki aylık tutar (TL)' : aylik ? 'Aylık tutar (TL)' : 'Tutar (TL)';
    const t = tutarOku($('eldenTutar').value), n = ayOku(), g = $('eldenTarih').value;
    $('eldenOzet').textContent = aylik && t && g && n >= (devam ? 1 : 2) && n <= EN_COK_AY && Number.isInteger(n) && gecerli().every(z => tutarOku(z.yazi))
      ? `Toplam ${para(toplamTutar({ tutar: t, adet: n, zamlar: gecerli().map(z => ({ n: z.n, tutar: tutarOku(z.yazi) })) }))}, son ödeme ${gun(odemeGunu(g, n - 1))}. Günü gelen ay kendiliğinden eklenir.` : '';
  };
  $('eldenTek').onclick = () => { aylik = false; yenile(); };
  $('eldenAylik').onclick = () => { aylik = true; yenile(); };
  ad.oninput = katTahmin;
  for (const id of ['eldenTutar', 'eldenTarih', 'eldenAy']) $(id).oninput = () => { if (id === 'eldenTarih' && devam && $(id).value) { sonCiz(); zamCiz(); } yenile(); };
  $('eldenForm').oninput = () => { $('eldenHata').textContent = ''; };
  $('eldenVazgec').onclick = () => p.close();
  $('eldenForm').onsubmit = e => {
    e.preventDefault();
    const isim = ad.value.replace(/\s+/g, ' ').trim(), tutar = tutarOku($('eldenTutar').value), tarih = $('eldenTarih').value;
    const adet = aylik ? ayOku() : 1;
    const hata = !isim ? 'Ne için olduğunu yaz.' : !tutar ? 'Tutarı rakamla yaz, örneğin 1.500 veya 1500,50.' : !/^20\d{2}-/.test(tarih) ? 'Tarih seç.'
      : aylik && !(Number.isInteger(adet) && adet >= (devam ? 1 : 2) && adet <= EN_COK_AY) ? `Ay sayısı 2 ile ${EN_COK_AY} arasında olmalı.`
        : gecerli().some(z => !tutarOku(z.yazi)) ? 'Yeni tutarı rakamla yaz veya o satırı sil.'
          : new Set(gecerli().map(z => z.n)).size < gecerli().length ? 'Aynı aya iki fiyat yazılmış.' : '';
    $('eldenHata').textContent = hata;
    if (hata) return $('eldenHata').scrollIntoView({ block: 'center' });
    const kural = kat.value === katBul({ isyeri: isim }) ? {} : { [anahtar(isim)]: kat.value };
    if (!v.eldenKaydet({ id: eski?.id, ad: isim, tutar, tarih, adet,
      ...(adet > 1 && gecerli().length && { zamlar: gecerli().map(z => ({ n: z.n, tutar: tutarOku(z.yazi) })) }) }, kural)) { $('eldenHata').textContent = 'Kaydedilemedi.'; return; }
    p.close();
    // Eklenen harcamanın göründüğü döneme git (ileri tarihliyse olduğu yerde kal).
    if (eski) bildir(`${isim} güncellendi`);
    else if (tarih <= bugun()) {
      const son = Array.from({ length: adet }, (_, n) => odemeGunu(tarih, n)).filter(t => t <= bugun()).at(-1);
      ay = donemAyi(son, kesimler());
      bildir(`${isim} eklendi`);
    } else bildir(`${isim} kaydedildi, ${gun(tarih)} günü eklenecek`);
    ciz();
  };
  yenile();
  p.showModal();
}
$('eldenYeni').onclick = () => eldenSor();

function kategorilerCiz() {
  $('katListe').replaceChildren(...v.veri.kategoriler.map(k => {
    const s = el('div', 'islem');
    s.append(simgeYap(k.id), el('b', 'orta', k.ad),
      dugme('kalem', `${k.ad} adını değiştir`, async () => {
        const ad = await adSor('Kategori adı', k.ad);
        if (!ad) return;
        if (!v.kategoriAdi(k.id, ad)) bildir('Kaydedilemedi');
        ciz();
      }),
      dugme('sil', `${k.ad} kategorisini sil`, () => {
        if (!confirm(`${k.ad} silinsin mi? İçindeki harcamalar silinmez, hazır kategorilerine döner.`)) return;
        if (!v.kategoriSil(k.id)) bildir('Silinemedi');
        ciz();
      }));
    return s;
  }));
}
$('katEkle').onclick = async () => {
  const ad = await adSor('Yeni kategori');
  if (!ad) return;
  bildir(v.kategoriEkle(ad) ? `${ad} eklendi` : 'Kaydedilemedi');
  ciz();
};

// Hazır kategoride simge, kullanıcınınkinde baş harf.
function simgeYap(k) {
  const s = el('span', 'simge ' + katSinif(k));
  s.append(ozelKat(k) ? katAd(k).slice(0, 1).toLocaleUpperCase('tr-TR') : ikon(k));
  return s;
}

// "Enpara, VakıfBank" veya eksik varsa "Enpara, VakıfBank eksik": eksik ekstre ayı olduğundan ucuz gösterir.
function bankaDurumu(m) {
  const bankalar = [...new Set(v.veri.ekstreler.map(e => e.banka))].sort();
  return bankalar.map(b => b + (v.veri.ekstreler.some(e => e.banka === b && e.tarih.startsWith(m)) ? '' : ' eksik')).join(', ');
}

// Ortalamayla kıyas: ok + fark. Düşük yeşil, yüksek kırmızı; %1'den küçük fark "ortalama" sayılır.
const tamPara = k => Math.round(k / 100).toLocaleString('tr-TR') + ' TL';
function kiyas(tutar, ortalama) {
  const fark = tutar - ortalama;
  if (Math.abs(fark) < Math.max(100, ortalama * 0.01)) return { sinif: '', kisa: ['Ortalama'], uzun: 'Ortalamayla aynı.' };
  const az = fark < 0;
  return { sinif: az ? 'dusuk' : 'yuksek', kisa: [ikon(az ? 'dusuk' : 'yuksek'), tamPara(Math.abs(fark))],
    uzun: `Ortalamadan ${tamPara(Math.abs(fark))} ${az ? 'az' : 'fazla'}` };
}

function kiyasYaz(f) {
  const e = el('small', 'kiyas ' + f.sinif);
  e.append(...f.kisa);
  e.setAttribute('aria-label', f.uzun);
  return e;
}

// Ay x banka çizelgesi: hangi ayın hangi ekstresi yüklü, hangisi eksik.
function yukluCiz(a) {
  const bankalar = [...new Set(v.veri.ekstreler.map(e => e.banka))].sort();
  const liste = [];
  for (let m = a.at(-1); m >= a[0]; m = kaydir(m, -1)) liste.push(m);
  let eksik = 0;
  const govde = liste.map(m => {
    const tr = el('tr');
    const th = el('th', '', ayAdi(m));
    th.scope = 'row';
    tr.append(th, ...bankalar.map(b => {
      const l = v.veri.ekstreler.filter(e => e.banka === b && e.tarih.startsWith(m));
      const td = el('td', l.length ? 'var' : 'yok');
      if (l.length) td.append(ikon('tamam'), l.length > 1 ? `${l.length} ekstre` : kisaGun(l[0].tarih, m.slice(0, 4)),
        ...l.filter(e => e.borc !== null).map(e => el('small', '', para(e.borc))));
      else { eksik++; td.textContent = 'Eksik'; }
      return td;
    }));
    return tr;
  });
  const bas = el('tr');
  bas.append(...['Ekstre ayı', ...bankalar].map(b => Object.assign(el('th', '', b), { scope: 'col' })));
  $('yukluTablo').replaceChildren(bas, ...govde);
  $('yukluOzet').textContent = eksik ? `${eksik} eksik` : 'Tamam';
}

const netTopla = l => l.reduce((t, i) => t + i.net, 0);

// dolu: dönemde ekstresi olan ay sayısı; ort: tutarlar aylık ortalama gösterilsin mi
// kiyasAy: 0 ise kıyas yok, değilse tüm zamanlardaki kayıtlı ay sayısı
function ozetCiz(hepsi, islemler, dolu, ort, kiyasAy, ortIcinde) {
  const grupla = l => {
    const g = {};
    for (const i of l) if (i.net > 0) (g[katBul(i)] ||= []).push(i);
    return g;
  };
  // Sıra bütün kayıtların toplamına göredir ve her dönemde aynıdır: ay değişince satırlar yer değiştirmez.
  const genel = Object.entries(grupla(hepsi.flatMap(e => e.islemler))).map(([k, l]) => [k, netTopla(l)]).sort((x, y) => y[1] - x[1]);
  const genelTutar = Object.fromEntries(
    Object.entries(grupla(hepsi.filter(ortIcinde).flatMap(e => e.islemler))).map(([k, l]) => [k, netTopla(l)]));
  const g = grupla(islemler);
  const satirlar = genel.map(([k]) => [k, g[k] || [], netTopla(g[k] || [])]);
  const toplam = satirlar.reduce((s, [, , t]) => s + t, 0) || 1;
  const iadeler = islemler.filter(i => i.say && i.tur === 'iade');
  const ac = k => { acik = acik === k ? null : k; yeniAcildi = true; ciz(); yeniAcildi = false; };

  // Şerit: toplamın kategorilere bölünüşü. Aynı bilgi listede yazılı olduğu için okuyucuya gizli.
  $('serit').replaceChildren(...satirlar.filter(([, , t]) => t > 0).map(([k, , t]) => {
    const p = el('span', katSinif(k));
    p.style.flexGrow = t / toplam;
    p.onclick = () => ayrintiAc(k);
    return p;
  }));

  const yap = (k, simge, ad, alt, tutar, not, icerik) => {
    const grup = el('div', 'grup' + (acik === k ? ' acik' : '') + (tutar ? '' : ' bosKat'));
    const b = el('button', 'ozet');
    b.setAttribute('aria-expanded', acik === k);
    const orta = el('span', 'orta'), sag = el('span', 'sagda');
    orta.append(el('b', '', ad), el('small', '', alt));
    sag.append(el('span', 'tutar', para(tutar)), not instanceof Node ? not : el('small', '', not));
    b.append(simge, orta, sag, ikon('asagi'));
    b.onclick = () => ac(k);
    grup.append(b);
    if (acik === k) {
      const liste = el('div', 'altListe' + (yeniAcildi ? ' hareketli' : ''));
      liste.append(...icerik());
      grup.append(liste);
    }
    return grup;
  };
  const yil = ay.slice(0, 4);

  $('ayOzet').replaceChildren(...sirala(satirlar, x => katAd(x[0]), x => x[2]).map(([k, liste, tutar]) => {
    const gosterilen = Math.round(tutar / (ort ? dolu : 1));
    let not = el('small', '', (ort ? 'ayda, ' : '') + `%${Math.round(tutar / toplam * 100)}`);
    if (kiyasAy) not = kiyasYaz(kiyas(gosterilen, (genelTutar[k] || 0) / kiyasAy));
    const b = el('button', 'ozet' + (tutar ? '' : ' bosKat')), orta = el('span', 'orta'), sag = el('span', 'sagda');
    orta.append(el('b', '', katAd(k)), el('small', '', `${liste.length} harcama` + (kiyasAy && tutar ? `, %${Math.round(tutar / toplam * 100)}` : '')));
    sag.append(el('span', 'tutar', para(gosterilen)), not);
    b.append(simgeYap(k), orta, sag, ikon('sag'));
    b.onclick = () => ayrintiAc(k);
    const grup = el('div', 'grup');
    grup.append(b);
    return grup;
  }));

  // İadeler ayrı durur; eşleşenler alışverişinden düşülmüştür, burada yalnız gösterilir.
  const iadeVar = hepsi.some(e => e.islemler.some(i => i.say && i.tur === 'iade'));
  $('iadeOzet').hidden = !iadeVar;
  if (!iadeVar) return;
  const simge = el('span', 'simge k-iade');
  simge.append(ikon('iade'));
  const bulunamayan = iadeler.filter(i => !i.es).length;
  $('iadeOzet').replaceChildren(yap('iade', simge, 'İadeler', `${iadeler.length} iade`,
    -iadeler.reduce((t, i) => t + i.tutar, 0) || 0, bulunamayan ? `${bulunamayan} eşleşmedi` : 'toplam', () => iadeler.length
      ? [el('p', 'hesap', 'Eşleşen iade, alışverişinden düşülür.' + (bulunamayan
        ? ` Eşleşmeyen ${para(-iadeler.filter(i => !i.es).reduce((t, i) => t + i.tutar, 0))} düşülmedi; ekstre borcun bu kadar daha düşük.` : '')),
        ...[...iadeler].sort(yeniden).map(i => satir({ ...i, tur: 'iadeListe', not: i.es
          ? (i.es.adet > 1 ? `${i.es.adet} alışverişle` : `${kisaGun(i.es.tarih, yil)} alışverişiyle`) + ` eşleşti (${para(i.es.tutar)})` : 'Alışverişi bulunamadı, düşülmedi' }, yil))]
      : [el('p', 'hesap', 'Bu dönemde iade yok.')]));
}

// ---- ayrıntı ekranı: bir kategori (veya 'hepsi') ay ay ----
let durum = null;    // son çizimin verisi
let ayrinti = null;  // {k, m, tum, yer, acikListe}; m seçili ay, null ise ana ekrandaki dönem; tum: listede bütün aylar; yer: açık iş yeri
let ekranaGit = () => {};
let donusYeri = 0, donusEkran = 'harcama';
export const ekranBagla = f => { ekranaGit = f; };

function ayrintiAc(k, m = donem === '1' ? ay : null, tum = false) {
  donusYeri = scrollY;
  donusEkran = $('oneri').hidden ? 'harcama' : 'oneri';
  ayrinti = { k, m, tum };
  ayrintiCiz();
  ekranaGit('ayrinti');
  const g = $('grafik');
  (g.querySelector('.secili') ?? g.lastElementChild)?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
export function ayrintiKapat() {
  if (!ayrinti) return false;
  ayrinti = null;
  if (donusEkran === 'oneri') oneriCiz(); // kategori değişmiş olabilir
  ekranaGit(donusEkran);
  scrollTo(0, donusYeri);
  return true;
}
$('ayrintiGeri').onclick = ayrintiKapat;
$('ayAy').onclick = () => ayrintiAc('hepsi');

// ---- öneriler ----
let oneriDonus = 0;
$('oneriAc').onclick = () => { oneriDonus = scrollY; oneriCiz(); ekranaGit('oneri'); };
export function oneriKapat() {
  if ($('oneri').hidden) return false;
  ekranaGit('harcama');
  scrollTo(0, oneriDonus);
  return true;
}
$('oneriGeri').onclick = oneriKapat;

function oneriCiz() {
  const { hepsi, ortAylar } = durum;
  // Bankalardan birinin ekstresi eksik ay kıyası bozar; yeterince tam ay varsa yalnız onlara bakılır.
  const tamAylar = ortAylar.filter(x => !bankaDurumu(x).includes('eksik'));
  const aylar = (tamAylar.length ? tamAylar : ortAylar).slice(-6);
  const s = oneriler(aylar.map(x => ({ ay: x, islemler: hepsi.filter(e => e.tarih.startsWith(x)).flatMap(e => e.islemler).filter(i => i.net > 0) })), katBul);
  const pay = s.ort ? s.kisilabilir / s.ort : 0;
  $('oneriAlt').textContent = s.n > 1 ? `Aylık ortalama harcaman, ${s.n} ekstre ayına göre` : `${ayAdi(s.ay)} harcaman`;
  $('oneriOrt').replaceChildren(...buyukPara(Math.round(s.ort)));
  $('oneriSerit').firstElementChild.style.flexGrow = 1 - pay;
  $('oneriSerit').lastElementChild.style.flexGrow = pay;
  $('oneriPay').replaceChildren(...[['Temel ve düzenli', s.ort - s.kisilabilir], ['Kısılabilir', s.kisilabilir]].map(([ad, t]) => {
    const e = el('div');
    e.append(el('dt', '', ad), el('dd', 'tutar', tamPara(t)));
    return e;
  }));
  $('oneriOzet').textContent = s.kisilabilir ? `Kısılabilir: yeme içme, internet alışverişi, giyim, eğlence ve abonelik. Bunları %10 azaltırsan ayda ${tamPara(s.kisilabilir / 10)}, yılda ${tamPara(s.kisilabilir * 1.2)} cebinde kalır.` : '';
  $('oneriListe').replaceChildren(...s.liste.map(o => {
    const b = el('button', 'ozet oneri'), orta = el('span', 'orta');
    const simge = o.k === 'hepsi' ? el('span', 'simge k-diger') : simgeYap(o.k);
    if (o.k === 'hepsi') simge.append(ikon('cuzdan'));
    orta.append(el('b', '', o.baslik ?? `${katAd(o.k)} son ayda arttı`), el('small', '', o.metin));
    if (o.tasarruf) orta.append(el('span', 'kalan', `Ayda yaklaşık ${tamPara(o.tasarruf)} kalır`));
    b.append(simge, orta, ikon('sag'));
    b.onclick = () => ['artis', 'zam', 'abonelik', 'taksit'].includes(o.tur) ? ayrintiAc(o.k, s.ay) : ayrintiAc(o.k, null, true);
    return b;
  }));
  if (!s.liste.length) $('oneriListe').append(el('p', 'hesap', s.n > 1 ? 'Belirgin bir fazlalık bulunamadı.' : 'Öneri için birkaç ayın ekstresini ekle.'));
}

function ayrintiCiz() {
  const { hepsi, a, ortAylar, bas, son } = durum, { k, m } = ayrinti;
  const tumu = k === 'hepsi';
  const sec = l => l.filter(i => i.net > 0 && (tumu || katBul(i) === k));
  const ayda = {};
  for (const e of hepsi) (ayda[e.tarih.slice(0, 7)] ||= []).push(...sec(e.islemler));
  const tutar = x => netTopla(ayda[x] || []);
  const butun = Object.values(ayda).flat();
  if (!butun.length) return ayrintiKapat(); // son harcaması başka kategoriye taşındı
  const aralikta = x => m ? x === m : x >= bas && x <= son;
  const ortalama = ortAylar.reduce((t, x) => t + tutar(x), 0) / ortAylar.length;

  const simge = tumu ? el('span', 'simge k-hepsi') : simgeYap(k);
  if (tumu) simge.append(ikon('cuzdan'));
  $('ayrintiAd').replaceChildren(simge, el('h2', '', tumu ? 'Bütün harcamalar' : katAd(k)));

  // Seçili dönem
  const secili = a.filter(aralikta), liste = secili.flatMap(x => ayda[x] || []), toplam = netTopla(liste);
  const kes = kesimler();
  $('ayrintiDonem').textContent = !m && donem === 'tum' ? 'Tüm zamanlar'
    : kes.length ? donemAdi(kes, m ?? bas, m ?? son) : m || bas === son ? ayAdi(m ?? bas) : `${ayAdi(bas)} – ${ayAdi(son)}`;
  $('ayrintiTutar').replaceChildren(...buyukPara(toplam));
  const kisa = [`${liste.length} harcama`];
  if (!tumu) {
    const genel = netTopla(hepsi.filter(e => aralikta(e.tarih.slice(0, 7))).flatMap(e => e.islemler)) || 1;
    kisa.push(`toplam harcamada payı %${Math.round(toplam / genel * 100)}`);
  }
  const kiyasVar = secili.length === 1 && ortAylar.length > 1 && ortAylar.includes(secili[0]);
  const fark = kiyasVar && kiyas(toplam, ortalama);
  if (fark) fark.kisa = fark.sinif ? [fark.kisa[0], `${fark.uzun.replace('Ortalamadan ', '')} (ortalamaya göre)`] : [fark.uzun.replace('.', '')];
  $('ayrintiKiyas').replaceChildren(...(fark ? [kiyasYaz(fark)] : []), el('span', '', kisa.join(', ')));

  // Ay ay çubuklar. Tek seri: renk kategorinin rengi, seçili olmayanlar soluk.
  const kolonlar = [];
  for (let x = a[0]; x <= a.at(-1); x = kaydir(x, 1)) kolonlar.push(x);
  const enCok = Math.max(...kolonlar.map(tutar), ortalama) || 1;
  $('grafik').className = tumu ? 'k-hepsi' : katSinif(k);
  $('grafik').style.setProperty('--ort', ortalama / enCok);
  $('grafik').replaceChildren(...kolonlar.map((x, n) => {
    const b = el('button', (aralikta(x) ? 'secili' : '') + (ortAylar.includes(x) ? '' : ' yarim')), t = tutar(x);
    const alan = el('span', 'alan'), cubuk = el('i');
    cubuk.style.height = t / enCok * 100 + '%';
    if (t) alan.append(cubuk);
    const d = new Date(x + '-15T12:00:00');
    b.append(alan, el('span', '', d.toLocaleDateString('tr-TR', { month: 'short' })), el('small', '', n === 0 || x.endsWith('-01') ? x.slice(0, 4) : ''));
    b.setAttribute('aria-label', `${ayAdi(x)}: ${a.includes(x) ? para(t) : 'kayıt yok'}`);
    b.setAttribute('aria-pressed', aralikta(x));
    b.disabled = !a.includes(x);
    b.onclick = () => {
      const yer = $('grafik').scrollLeft;
      ayrinti.tum = false; // ay seçilince liste o aya iner
      ayrinti.m = x === m && donem !== '1' ? null : x; // seçili aya yeniden dokununca dönemin tamamı
      ayrintiCiz();
      $('grafik').scrollLeft = yer;
    };
    return b;
  }));
  $('grafikOrt').textContent = `Aylık ortalama ${tamPara(ortalama)}`;
  $('grafikNot').hidden = kolonlar.every(x => ortAylar.includes(x) || !a.includes(x));

  // Özet sayılar
  const sirali = [...ortAylar].sort((x, y) => tutar(y) - tutar(x));
  $('sayilar').replaceChildren(...[
    ['En yüksek ay', tamPara(tutar(sirali[0])), ayAdi(sirali[0])],
    ['En düşük ay', tamPara(tutar(sirali.at(-1))), ayAdi(sirali.at(-1))],
    ['Harcama başına', tamPara(netTopla(butun) / butun.length), `${butun.length} harcama`],
    ['Şimdiye kadar', tamPara(netTopla(butun)), `${a.length} ayda`]
  ].map(([ad, deger, not]) => {
    const e = el('div');
    e.append(el('small', '', ad), el('b', 'tutar', deger), el('small', '', not));
    return e;
  }));

  for (const [id, yon] of [['ayrintiOnceki', -1], ['ayrintiSonraki', 1]]) {
    const hedef = m ? a[a.indexOf(m) + yon] : komsu(a, ay, donem, yon);
    $(id).style.visibility = !m && donem === 'tum' ? 'hidden' : '';
    $(id).disabled = !hedef;
    $(id).onclick = () => {
      ayrinti.tum = false;
      if (m) { ayrinti.m = hedef; ayrintiCiz(); } else { ay = hedef; ciz(); }
      $('grafik').querySelector('.secili')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    };
  }

  // Harcamalar iş yerine göre; dokununca o yerdeki ödemeler açılır.
  for (const [id, deger] of [['kapsamDonem', false], ['kapsamTum', true]]) {
    $(id).classList.toggle('secili', !!ayrinti.tum === deger);
    $(id).setAttribute('aria-pressed', !!ayrinti.tum === deger);
    $(id).onclick = () => { ayrinti.tum = deger; ayrintiCiz(); };
  }
  $('kapsam').hidden = liste.length === butun.length; // dönem zaten her şeyi kapsıyorsa seçim anlamsız
  const yerler = isyerineGore(ayrinti.tum ? butun : liste);
  const enBuyuk = Math.max(...yerler.map(y => y.tutar), 1), yil = (secili.at(-1) ?? a.at(-1)).slice(0, 4);
  const gosterilen = ayrinti.acikListe || yerler.length <= 12 ? yerler : yerler.slice(0, 10);
  const yerGoster = [];
  $('yerler').className = 'yuzey ' + $('grafik').className;
  $('yerler').replaceChildren(...gosterilen.map(y => {
    const grup = el('div', 'yerGrup'), e = el('button', 'yer'), c = el('span', 'cizgi'), ilk = y.liste[0], tek = y.liste.length === 1;
    c.append(el('i'));
    c.firstChild.style.width = y.tutar / enBuyuk * 100 + '%';
    const alt = [tek ? kisaGun(ilk.tarih, yil) : `${y.liste.length} harcama, son ${kisaGun(ilk.tarih, yil)}`,
      tek && ilk.banka, tek && ilk.taksit && `${ilk.taksit[0]}/${ilk.taksit[1]} taksit`, tumu && katAd(katBul(ilk))];
    e.append(el('b', '', y.ad), el('span', 'tutar', para(y.tutar)), el('small', '', alt.filter(Boolean).join(', ')), c, ikon('asagi'));
    const odemeler = el('div', 'odemeler');
    odemeler.append(...y.liste.map(i => {
      const s = el('div'), sol = el('span');
      const not = [i.banka, i.yer, i.isyeri !== y.ad && i.isyeri, i.taksit && `${i.taksit[0]}/${i.taksit[1]} taksit`, i.iadeTutar && `${para(i.iadeTutar)} iade edildi`];
      sol.append(el('b', '', gun(i.tarih)), el('small', '', not.filter(Boolean).join(', ')));
      s.append(sol, el('span', 'tutar', para(i.net)));
      return s;
    }));
    // Kategori iş yeri adına bağlıdır; zincirde her şubenin adı ayrıdır.
    const adlar = [...new Map(y.liste.map(i => [anahtar(i.isyeri), i])).values()];
    odemeler.prepend(...adlar.map(i => {
      const s = el('div', 'katSatir');
      s.append(el('small', '', adlar.length > 1 ? `Kategori, ${i.isyeri}` : 'Kategori'), katSecici(i));
      return s;
    }));
    const goster = () => {
      const ac = ayrinti.yer === y.k;
      grup.classList.toggle('acik', ac);
      odemeler.hidden = !ac;
      e.setAttribute('aria-expanded', ac);
    };
    e.onclick = () => { ayrinti.yer = ayrinti.yer === y.k ? null : y.k; yerGoster.forEach(f => f()); };
    yerGoster.push(goster);
    goster();
    grup.append(e, odemeler);
    return grup;
  }));
  if (!yerler.length) $('yerler').append(el('p', 'hesap', 'Bu dönemde harcama yok.'));
  if (gosterilen.length < yerler.length) {
    const b = el('button', 'dahaCok', `${yerler.length} iş yerinin hepsini göster`);
    b.onclick = () => { ayrinti.acikListe = true; ayrintiCiz(); };
    $('yerler').append(b);
  }
}

// Aynı iş yerinin harcamaları tek satır. Varsayılan sıra: en son harcanan yer önce.
function isyerineGore(liste) {
  const m = new Map();
  for (const i of [...liste].sort(yeniden)) {
    const g = isyeriGrubu(i.isyeri), y = m.get(g.anahtar) ?? { k: g.anahtar, ad: i.isyeri, tutar: 0, liste: [] };
    if (y.liste.length && anahtar(y.liste[0].isyeri) !== anahtar(i.isyeri)) y.ad = g.ad;
    y.tutar += i.net;
    y.liste.push(i);
    m.set(g.anahtar, y);
  }
  return sirala([...m.values()], y => y.ad, y => y.tutar);
}

// ---- yedek ----
async function yedekVer(gonder) {
  const desen = await desenSor('Yedek deseni', true);
  if (!desen) return;
  bildir('Yedek hazırlanıyor…');
  try {
    const ad = `param-nerede-${new Date().toISOString().slice(0, 10)}.pnyedek`;
    const icerik = await base64(new Blob([await v.yedekle(desen)]));
    if (!gonder(ad, 'application/octet-stream', icerik)) return bildir('Yedek alınamadı');
    v.yedekAlindi();
    bildir('Yedek hazır');
    ciz();
  } catch (h) {
    console.error(h);
    bildir('Yedek alınamadı');
  }
}
$('yedekAc').onclick = () => {
  $('yedekKutu').open = true;
  $('yedekKutu').scrollIntoView({ behavior: 'smooth' });
};
$('yedekIndir').onclick = () => yedekVer((...a) => APK.dosyaIndir(...a));
$('yedekPaylas').onclick = () => yedekVer((...a) => APK.dosyaPaylas(...a));
$('yedekSec').onclick = () => $('yedekDosya').click();
$('yedekDosya').onchange = async e => {
  const d = e.target.files[0];
  e.target.value = '';
  if (!d) return;
  let y, yeni;
  try { y = v.yedekOku(await d.text()); } catch { return bildir('Bu dosya Param Nerede yedeği değil'); }
  const desenli = y.kilit === 'desen';
  const giris = desenli ? await desenSor('Yedeğin deseni', false) : prompt('Bu eski bir yedek. Alırken yazdığın şifre:');
  if (!giris) return;
  bildir('Yedek açılıyor…');
  try { yeni = await v.yedekCoz(y, giris); } catch { return bildir(desenli ? 'Desen yanlış' : 'Şifre yanlış'); }
  if (!confirm(`Yedekte ${yeni.ekstreler.length} ekstre, ${yeni.elden.length} elden harcama var. Telefondaki kayıtların yerine geçsin mi?`)) return;
  bildir(v.geriYukle(yeni) ? 'Yedek geri yüklendi' : 'Geri yüklenemedi');
  ciz();
};

v.yukle();
ciz();
