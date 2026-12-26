// Harcama ekranı: ekstre önizleme, aylık liste, yedek.
import { $, APK, base64, bildir } from './ortak.js';
import * as v from './veri.js';
import { KATEGORILER, anahtar, kategori } from './kategori.js';
import { DONEMLER, aralik, komsu } from './donem.js';
import { ikon } from './ikon.js';
import { desenSor } from './desen.js';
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
  if (etiket.length) orta.append(...etiket.map(e => el('span', 'etiket', e)));
  const sag = el('span', 'sagda');
  sag.append(el('span', 'tutar' + (i.tutar < 0 ? ' eksi' : ''), para(i.tutar)));
  if (i.tur !== 'odeme') sag.append(kutu ? el('small', '', katAd(katBul(i))) : katSecici(i));
  s.append(orta, sag);
  return s;
}

// ---- önizleme ----
let taslak = null, bitti = null;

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
  $('onVar').hidden = !v.kayitliMi(taslak.id);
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
let acik = null;     // altında harcamaları açık kategori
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

const aylar = () => [...new Set(v.veri.ekstreler.map(e => e.tarih.slice(0, 7)))].sort();
const yeniden = (x, y) => x.tarih < y.tarih ? 1 : x.tarih > y.tarih ? -1 : 0;

export function ciz() {
  $('bozuk').hidden = !v.bozuk;
  $('yalnizApk').hidden = !!APK;
  $('yedekKutu').hidden = !APK;
  const a = aylar();
  $('katKutu').hidden = !APK;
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
  if (!a.includes(ay)) ay = a.at(-1);

  for (const b of $('donemler').children) {
    b.classList.toggle('secili', b.dataset.donem === donem);
    b.setAttribute('aria-pressed', b.dataset.donem === donem);
  }
  for (const [id, yon] of [['ayGeri', -1], ['ayIleri', 1]]) {
    const hedef = komsu(a, ay, donem, yon);
    $(id).hidden = donem === 'tum';
    $(id).disabled = !hedef;
    $(id).onclick = () => { ay = hedef; ciz(); };
  }
  const [bas, son] = aralik(ay, donem);
  $('ayAd').textContent = donem === 'tum' ? 'Tüm zamanlar' : bas === son ? ayAdi(ay) : `${ayAdi(bas)} – ${ayAdi(son)}`;

  const ekstreler = v.veri.ekstreler.filter(e => e.tarih.slice(0, 7) >= bas && e.tarih.slice(0, 7) <= son);
  // Birden çok banka varsa satırda banka adı görünür.
  const cokBanka = new Set(v.veri.ekstreler.map(e => e.banka)).size > 1;
  const islemler = ekstreler.flatMap(e => cokBanka ? e.islemler.map(i => ({ ...i, banka: e.banka })) : e.islemler);
  const toplam = topla(islemler);
  const dolu = a.filter(x => x >= bas && x <= son).length;
  // Ortalama yalnız ekstresi kayıtlı aylara bölünür; boş aylar ortalamayı düşürmesin.
  const bol = donem !== '1' && ortalamaMi ? dolu : 1;
  $('gorunum').hidden = donem === '1';
  for (const [id, deger] of [['gorToplam', false], ['gorOrtalama', true]]) {
    $(id).classList.toggle('secili', ortalamaMi === deger);
    $(id).setAttribute('aria-pressed', ortalamaMi === deger);
  }
  $('ayToplam').replaceChildren(...buyukPara(Math.round(toplam / bol)));
  $('ortalama').textContent = donem === '1' ? adet(islemler.filter(i => i.say))
    : ortalamaMi ? `Aylık ortalama. Toplam ${para(toplam)}, kayıtlı ${dolu} aya bölündü.`
      : `${dolu} ayın toplamı, ${adet(islemler.filter(i => i.say))}`;
  ozetCiz(islemler, bol);
  $('ayListe').replaceChildren(...[...ekstreler].reverse().flatMap(e => {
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

function kategorilerCiz() {
  const dugme = (simge, etiket, is) => {
    const b = el('button', 'simgeli');
    b.append(ikon(simge));
    b.setAttribute('aria-label', etiket);
    b.onclick = is;
    return b;
  };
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

const adet = l => {
  const iade = l.filter(i => i.tutar < 0).length;
  return [l.length - iade && `${l.length - iade} harcama`, iade && `${iade} iade`].filter(Boolean).join(', ');
};

// bol: tutarların bölüneceği ay sayısı (toplam görünümünde 1)
function ozetCiz(islemler, bol) {
  const g = {};
  for (const i of islemler) if (i.say) (g[katBul(i)] ||= []).push(i);
  if (!(acik in g)) acik = null;
  const sirali = Object.entries(g).map(([k, l]) => [k, l, topla(l)]).sort((x, y) => y[2] - x[2]);
  const arti = sirali.reduce((s, [, , t]) => s + Math.max(t, 0), 0) || 1;
  const ac = k => { acik = acik === k ? null : k; ciz(); };

  // Şerit: toplamın kategorilere bölünüşü. Aynı bilgi listede yazılı olduğu için okuyucuya gizli.
  $('serit').classList.toggle('secimli', !!acik);
  $('serit').replaceChildren(...sirali.filter(([, , t]) => t > 0).map(([k, , t]) => {
    const p = el('span', katSinif(k) + (acik === k ? ' secili' : ''));
    p.style.flexGrow = t / arti;
    p.onclick = () => ac(k);
    return p;
  }));

  $('ayOzet').replaceChildren(...sirali.map(([k, liste, tutar]) => {
    const grup = el('div', 'grup' + (acik === k ? ' acik' : ''));
    const b = el('button', 'ozet');
    b.setAttribute('aria-expanded', acik === k);
    const orta = el('span', 'orta');
    orta.append(el('b', '', katAd(k)), el('small', '', adet(liste)));
    const sag = el('span', 'sagda');
    sag.append(el('span', 'tutar' + (tutar < 0 ? ' eksi' : ''), para(Math.round(tutar / bol))), el('small', '', (bol > 1 ? 'ayda, ' : '') + `%${Math.round(Math.max(tutar, 0) / arti * 100)}`));
    b.append(simgeYap(k), orta, sag, ikon('asagi'));
    b.onclick = () => ac(k);
    grup.append(b);
    if (acik === k) {
      const alt = el('div', 'altListe');
      // Satırlar gerçek tutardır; üstteki ortalamayla karışmasın.
      if (bol > 1) alt.append(el('p', 'hesap', `Aşağıdakilerin toplamı ${para(tutar)}. ${bol} aya bölününce ayda ${para(Math.round(tutar / bol))}.`));
      alt.append(...[...liste].sort(yeniden).map(i => satir(i, ay.slice(0, 4))));
      grup.append(alt);
    }
    return grup;
  }));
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
  if (!confirm(`Yedekte ${yeni.ekstreler.length} ekstre var. Telefondaki kayıtların yerine geçsin mi?`)) return;
  bildir(v.geriYukle(yeni) ? 'Yedek geri yüklendi' : 'Geri yüklenemedi');
  ciz();
};

v.yukle();
ciz();
