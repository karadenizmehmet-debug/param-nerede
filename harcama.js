// Harcama ekranı: ekstre önizleme, aylık liste, yedek.
import { $, APK, base64, bildir } from './ortak.js';
import * as v from './veri.js';
import { KATEGORILER, anahtar, kategori } from './kategori.js';
import { DONEMLER, aralik, komsu } from './donem.js';

const para = k => (k / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
const gun = t => t.split('-').reverse().join('.');
const ayAdi = a => new Date(a + '-15T12:00:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
const katBul = i => kategori(i.isyeri, v.veri.kurallar);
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
  s.value = katBul(i);
  s.onchange = () => {
    const k = s.value;
    bildir(v.kuralKaydet(anahtar(i.isyeri), k) ? `${i.isyeri} artık hep: ${KATEGORILER[k]}` : 'Kaydedilemedi');
    ciz();
  };
  return s;
}

function satir(i, kutu) {
  const s = el(kutu ? 'label' : 'div', 'islem' + (i.say ? '' : ' sayilmaz'));
  if (kutu) s.append(kutu);
  const orta = el('span', 'orta');
  orta.append(el('b', '', i.isyeri));
  const ek = [gun(i.tarih), i.banka, i.yer, i.taksit && `taksit ${i.taksit[0]}/${i.taksit[1]}`,
    i.tur === 'iade' && 'iade', i.tur === 'odeme' && 'kart ödemesi'].filter(Boolean);
  orta.append(el('small', '', ek.join(' · ')));
  if (i.tur !== 'odeme') orta.append(kutu ? el('small', 'katAd', KATEGORILER[katBul(i)]) : katSecici(i));
  s.append(orta, el('span', 'tutar', para(i.tutar)));
  return s;
}

// ---- önizleme ----
let taslak = null, bitti = null;

export function onizle(ekstre, kapaninca) {
  bitti = kapaninca;
  taslak = { ...ekstre, id: v.ekstreId(ekstre), islemler: ekstre.islemler.map(i => ({ ...i, say: i.tur !== 'odeme' })) };
  $('onBaslik').textContent = `${taslak.banka} · ${gun(taslak.tarih)} ekstresi`;
  const sorun = taslak.fark !== 0 || taslak.okunamayan.length;
  $('onDenetim').className = sorun ? 'uyari' : 'tamam';
  $('onDenetim').textContent = !sorun
    ? `✓ ${taslak.islemler.length} satır okundu, toplam ekstre borcuyla (${para(taslak.borc)}) aynı.`
    : taslak.fark === null ? '⚠ Ekstre toplamı bulunamadı, satırları ekstreyle karşılaştır.'
      : `⚠ Eksik veya yanlış satır olabilir. Fark: ${para(taslak.fark)}.` + (taslak.okunamayan.length ? ` Okunamayan: ${taslak.okunamayan.join(' | ')}` : '');
  $('onVar').hidden = !v.kayitliMi(taslak.id);
  const toplam = () => { $('onToplam').textContent = `Harcama: ${para(topla(taslak.islemler))}`; };
  $('onListe').replaceChildren(...taslak.islemler.map(i => {
    const k = Object.assign(el('input'), { type: 'checkbox', checked: i.say });
    const s = satir(i, k);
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

const aylar = () => [...new Set(v.veri.ekstreler.map(e => e.tarih.slice(0, 7)))].sort();
const yeniden = (x, y) => x.tarih < y.tarih ? 1 : x.tarih > y.tarih ? -1 : 0;

export function ciz() {
  $('bozuk').hidden = !v.bozuk;
  $('yalnizApk').hidden = !!APK;
  $('yedekKutu').hidden = !APK;
  const a = aylar();
  $('bosKayit').hidden = !APK || a.length > 0;
  $('aylik').hidden = !a.length;
  const gecen = v.veri.sonYedek ? (Date.now() - Date.parse(v.veri.sonYedek)) / 864e5 : Infinity;
  $('yedekHatirlat').hidden = !a.length || gecen <= 30;
  $('yedekDurum').textContent = v.veri.sonYedek ? `Son yedek: ${gun(v.veri.sonYedek)}` : 'Henüz yedek dosyası alınmadı.';
  if (!a.length) return;
  if (!a.includes(ay)) ay = a.at(-1);

  for (const b of $('donemler').children) {
    b.classList.toggle('secili', b.dataset.donem === donem);
    b.setAttribute('aria-pressed', b.dataset.donem === donem);
  }
  for (const [id, yon] of [['ayGeri', -1], ['ayIleri', 1]]) {
    const hedef = komsu(a, ay, donem, yon);
    $(id).disabled = !hedef;
    $(id).onclick = () => { ay = hedef; ciz(); };
  }
  const [bas, son] = aralik(ay, donem);
  $('ayAd').textContent = donem === 'yil' ? `${ay.slice(0, 4)} yılı` : bas === son ? ayAdi(ay) : `${ayAdi(bas)} – ${ayAdi(son)}`;

  const ekstreler = v.veri.ekstreler.filter(e => e.tarih.slice(0, 7) >= bas && e.tarih.slice(0, 7) <= son);
  // Birden çok banka varsa satırda banka adı görünür.
  const cokBanka = new Set(v.veri.ekstreler.map(e => e.banka)).size > 1;
  const islemler = ekstreler.flatMap(e => cokBanka ? e.islemler.map(i => ({ ...i, banka: e.banka })) : e.islemler);
  const toplam = topla(islemler);
  $('ayToplam').textContent = para(toplam);
  const dolu = a.filter(x => x >= bas && x <= son).length;
  $('ortalama').hidden = donem === '1';
  $('ortalama').textContent = `${dolu} ayın ekstresi kayıtlı · aylık ortalama ${para(Math.round(toplam / dolu))}`;
  ozetCiz(islemler);
  $('ayListe').replaceChildren(...[...ekstreler].reverse().flatMap(e => {
    const baslik = el('div', 'ekstreBas');
    baslik.append(el('span', '', `${e.banka} ${gun(e.tarih)} · borç ${para(e.borc)}` + (e.sonOdeme ? ` · son ödeme ${gun(e.sonOdeme)}` : '')));
    const sil = el('button', 'kucuk', 'Sil');
    sil.onclick = () => {
      if (!confirm(`${e.banka} ${gun(e.tarih)} ekstresi silinsin mi?`)) return;
      if (!v.ekstreSil(e.id)) bildir('Silinemedi');
      ciz();
    };
    baslik.append(sil);
    return [baslik, ...[...e.islemler].sort(yeniden).map(i => satir(i))];
  }));
}

function ozetCiz(islemler) {
  const g = {};
  for (const i of islemler) if (i.say) (g[katBul(i)] ||= []).push(i);
  if (!(acik in g)) acik = null;
  const sirali = Object.entries(g).map(([k, l]) => [k, l, topla(l)]).sort((x, y) => y[2] - x[2]);
  const arti = sirali.reduce((s, [, , t]) => s + Math.max(t, 0), 0) || 1;
  $('ayOzet').replaceChildren(...sirali.flatMap(([k, liste, tutar]) => {
    const oran = Math.max(tutar, 0) / arti * 100;
    const b = el('button', 'ozet' + (acik === k ? ' secili' : ''));
    b.setAttribute('aria-expanded', acik === k);
    const cubuk = el('span', 'cubuk');
    cubuk.append(el('i'));
    cubuk.firstChild.style.width = oran + '%';
    b.append(el('span', '', `${KATEGORILER[k]} (${liste.length}) ${acik === k ? '▴' : '▾'}`),
      el('span', 'tutar', `${para(tutar)} · %${Math.round(oran)}`), cubuk);
    b.onclick = () => { acik = acik === k ? null : k; ciz(); };
    if (acik !== k) return [b];
    const alt = el('div', 'altListe');
    alt.append(...[...liste].sort(yeniden).map(i => satir(i)));
    return [b, alt];
  }));
}

// ---- yedek ----
const sifreAl = () => {
  const s = $('yedekSifre').value;
  if (s.length < 8) { bildir('Yedek şifresi en az 8 karakter olmalı'); return null; }
  return s;
};

async function yedekVer(gonder) {
  const s = sifreAl();
  if (!s) return;
  if (s !== $('yedekSifre2').value) return bildir('İki şifre aynı değil');
  try {
    const ad = `param-nerede-${new Date().toISOString().slice(0, 10)}.pnyedek`;
    const icerik = await base64(new Blob([await v.yedekle(s)]));
    if (!gonder(ad, 'application/octet-stream', icerik)) return bildir('Yedek alınamadı');
    v.yedekAlindi();
    $('yedekSifre').value = $('yedekSifre2').value = '';
    bildir('Şifreli yedek hazır');
    ciz();
  } catch (h) {
    console.error(h);
    bildir('Yedek alınamadı');
  }
}
$('yedekIndir').onclick = () => yedekVer((...a) => APK.dosyaIndir(...a));
$('yedekPaylas').onclick = () => yedekVer((...a) => APK.dosyaPaylas(...a));
$('yedekSec').onclick = () => { if (sifreAl()) $('yedekDosya').click(); };
$('yedekDosya').onchange = async e => {
  const d = e.target.files[0], s = $('yedekSifre').value;
  e.target.value = '';
  if (!d) return;
  let yeni;
  try { yeni = await v.yedekCoz(await d.text(), s); } catch { return bildir('Şifre yanlış veya dosya yedek değil'); }
  if (!confirm(`Yedekte ${yeni.ekstreler.length} ekstre var. Telefondaki kayıtların yerine geçsin mi?`)) return;
  bildir(v.geriYukle(yeni) ? 'Yedek geri yüklendi' : 'Geri yüklenemedi');
  $('yedekSifre').value = $('yedekSifre2').value = '';
  ciz();
};

v.yukle();
ciz();
