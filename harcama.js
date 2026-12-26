// Harcama ekranı: ekstre önizleme, aylık liste, yedek.
import { $, APK, base64, bildir } from './ortak.js';
import * as v from './veri.js';

const para = k => (k / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' TL';
const gun = t => t.split('-').reverse().join('.');
const ayAdi = a => new Date(a + '-15T12:00:00').toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
const topla = l => l.filter(i => i.say).reduce((t, i) => t + i.tutar, 0);

function el(etiket, sinif, metin) {
  const e = document.createElement(etiket);
  if (sinif) e.className = sinif;
  if (metin !== undefined) e.textContent = metin;
  return e;
}

function satir(i, kutu) {
  const s = el(kutu ? 'label' : 'div', 'islem' + (i.say ? '' : ' sayilmaz'));
  if (kutu) s.append(kutu);
  const orta = el('span', 'orta');
  orta.append(el('b', '', i.isyeri));
  const ek = [gun(i.tarih), i.yer, i.taksit && `taksit ${i.taksit[0]}/${i.taksit[1]}`,
    i.tur === 'iade' && 'iade', i.tur === 'odeme' && 'kart ödemesi'].filter(Boolean);
  orta.append(el('small', '', ek.join(' · ')));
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
  bildir('Kaydedildi');
  kapat();
};
$('onVazgec').onclick = () => kapat();
function kapat() {
  taslak = null;
  ciz();
  bitti();
}

// ---- aylık liste ----
let ay = null;
const aylar = () => [...new Set(v.veri.ekstreler.map(e => e.tarih.slice(0, 7)))].sort();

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
  const n = a.indexOf(ay);
  $('ayGeri').disabled = n === 0;
  $('ayIleri').disabled = n === a.length - 1;
  $('ayGeri').onclick = () => { ay = a[n - 1]; ciz(); };
  $('ayIleri').onclick = () => { ay = a[n + 1]; ciz(); };
  $('ayAd').textContent = ayAdi(ay);
  const ekstreler = v.veri.ekstreler.filter(e => e.tarih.startsWith(ay));
  $('ayToplam').textContent = para(topla(ekstreler.flatMap(e => e.islemler)));
  $('ayListe').replaceChildren(...ekstreler.flatMap(e => {
    const bas = el('div', 'ekstreBas');
    bas.append(el('span', '', `${e.banka} · borç ${para(e.borc)}` + (e.sonOdeme ? ` · son ödeme ${gun(e.sonOdeme)}` : '')));
    const sil = el('button', 'kucuk', 'Sil');
    sil.onclick = () => {
      if (!confirm(`${e.banka} ${gun(e.tarih)} ekstresi silinsin mi?`)) return;
      if (!v.ekstreSil(e.id)) bildir('Silinemedi');
      ciz();
    };
    bas.append(sil);
    return [bas, ...[...e.islemler].sort((x, y) => x.tarih < y.tarih ? 1 : -1).map(i => satir(i))];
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
