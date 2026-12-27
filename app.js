import * as pdfjs from './vendor/pdf.min.mjs';
import { araliklar } from './maske.js';
import { resimPdf } from './pdf-yaz.js';
import { $, APK, base64, bildir } from './ortak.js';
import { ekstreOku } from './ekstre.js';
import { ayrintiKapat, ekranBagla, eldenSor, kayitliMi, onizle, oneriKapat } from './harcama.js';
import { ikon, ikonlariKoy } from './ikon.js';

const APP_VERSION = '0.18.0';
pdfjs.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs';

const APK_ADRES = 'https://github.com/karadenizmehmet-debug/param-nerede/releases/latest/download/param-nerede.apk';

// github.io altındaki diğer uygulamalarla karışmasın diye anahtarlar 'pn_' ile başlar.
const oku = k => { try { return localStorage.getItem('pn_' + k); } catch { return null; } };
const sakla = (k, v) => { try { localStorage.setItem('pn_' + k, v); } catch { /* gizli sekme */ } };

let sayfalar = [];   // {canvas, gorunum, ptEn, ptBoy, satirlar, otomatik[], elle[], kaldirilan:Set}
let pdfMi = false;
let hazir = [];      // paylaşılacak File listesi

ikonlariKoy();

// ---- tema, paylaş ----
function temaUygula(t) {
  document.documentElement.dataset.theme = t;
  $('tema').replaceChildren(ikon(t === 'dark' ? 'gunes' : 'ay'));
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#101a18' : '#eef2f0';
  APK?.temaRengi?.(t === 'dark'); // durum çubuğu
}
temaUygula(oku('tema') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
$('tema').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  sakla('tema', t);
  temaUygula(t);
};
$('uygPaylas').onclick = async () => {
  if (APK) return APK.metinPaylas('Param Nereye Gidiyor? ' + APK_ADRES);
  const veri = { title: 'Param Nereye Gidiyor?', url: location.origin + location.pathname };
  try {
    if (navigator.share) await navigator.share(veri);
    else { await navigator.clipboard.writeText(veri.url); bildir('Bağlantı kopyalandı'); }
  } catch { /* vazgeçildi */ }
};
$('surum').textContent = 'v' + APP_VERSION;
$('guncelle').href = APK_ADRES;

// ---- uygulama içi güncelleme (Android: Guncelleyici.java) ----
if (APK?.guncelle) {
  $('guncelle').removeAttribute('href');
  $('guncelle').setAttribute('role', 'button');
  $('guncelle').tabIndex = 0;
  $('guncelle').textContent = 'Güncelleme var mı bak';
  $('guncelle').onclick = () => { bildir('Bakılıyor…'); APK.guncelle(); };
  $('guncelle').onkeydown = e => { if (e.key === 'Enter') $('guncelle').click(); };
  $('guncelDugme').onclick = () => APK.guncelle();
  window.guncelleme = ([asama, mesaj]) => {
    $('guncelBant').hidden = asama === 'YOK' || asama === 'GUNCEL';
    if (asama === 'GUNCEL') bildir(mesaj);
    $('guncelMesaj').textContent = mesaj;
    $('guncelBant').className = asama === 'HATA' ? 'uyari' : 'tamam';
    $('guncelDugme').hidden = asama === 'INIYOR' || asama === 'KURULUYOR';
    $('guncelDugme').textContent = asama === 'HATA' ? 'Yeniden dene' : 'Güncelle';
  };
  const d = APK.guncelDurum();
  if (d) window.guncelleme(JSON.parse(d));
}

// ---- ekranlar ----
function goster(ekran) {
  for (const id of ['harcama', 'ayrinti', 'oneri', 'maske', 'secim', 'onizleme']) $(id).hidden = id !== ekran;
  $('sekmeHarcama').classList.toggle('secili', ['harcama', 'ayrinti', 'oneri'].includes(ekran));
  $('sekmeMaske').classList.toggle('secili', ekran === 'maske');
  $('sekmeHarcama').setAttribute('aria-current', ekran === 'harcama' ? 'page' : 'false');
  $('sekmeMaske').setAttribute('aria-current', ekran === 'maske' ? 'page' : 'false');
  document.body.classList.toggle('odak', ekran === 'onizleme'); // onay beklerken alt menü gizli
  scrollTo(0, 0);
}
ekranBagla(goster);
$('sekmeHarcama').onclick = () => { if (!ayrintiKapat() && !oneriKapat()) goster('harcama'); };
$('sekmeMaske').onclick = () => goster('maske');

// Android geri tuşu: true dönerse uygulama kapanmaz.
window.geri = () => {
  const pencere = document.querySelector('dialog[open]');
  if (pencere) { pencere.close(); return true; }
  if (!$('onizleme').hidden) { $('onVazgec').click(); return true; }
  if (ayrintiKapat() || oneriKapat()) return true;
  if ($('harcama').hidden) { goster('harcama'); return true; }
  return false;
};

let ekstre = null;
$('secHarcama').onclick = () => { onizle(ekstre, () => goster('harcama')); goster('onizleme'); };
$('secMaske').onclick = () => goster('maske');

// Satırı sütunlarına ayırır (null = sütun arası boşluk).
const parcala = s => s.kutular.reduce((p, k, i) => {
  if (k) p[p.length - 1] += s.metin[i]; else p.push('');
  return p;
}, ['']).map(t => t.trim());

// ---- kelimeler ----
$('kelimeler').value = oku('kelimeler') || '';
const kelimeler = () => $('kelimeler').value.split('\n').map(s => s.trim()).filter(Boolean);
$('kelimeler').onchange = () => {
  sakla('kelimeler', $('kelimeler').value);
  sayfalar.forEach(s => { s.otomatik = otomatikBul(s); s.kaldirilan.clear(); ciz(s); });
  degisti();
};

// ---- metin katmanı ----
const olcer = document.createElement('canvas').getContext('2d');

// Metin parçalarını satırlara toplar; her karakterin kutusunu (tuval koordinatı) çıkarır.
function satirlaraAyir({ items, styles }, vp) {
  const parcalar = items.filter(i => i.str.trim()).map(i => {
    const m = pdfjs.Util.transform(vp.transform, i.transform);
    const h = Math.hypot(m[2], m[3]);
    const boy = Math.hypot(m[0], m[1]) || 1;
    // Sayfa çizilirken yüklenen gömülü yazı tipiyle ölçülür; kutular harfe oturur.
    const font = `100px "${i.fontName}", ${styles[i.fontName]?.fontFamily || 'sans-serif'}`;
    return { str: i.str, font, x: m[4], y: m[5], h, w: i.width * vp.scale, cos: m[0] / boy, sin: m[1] / boy };
  }).sort((a, b) => a.y - b.y || a.x - b.x);

  const gruplar = [];
  for (const p of parcalar) {
    const g = gruplar.at(-1);
    if (g && Math.abs(g.y - p.y) < p.h * 0.5) g.p.push(p);
    else gruplar.push({ y: p.y, p: [p] });
  }
  return gruplar.map(g => {
    g.p.sort((a, b) => a.x - b.x);
    let metin = '', son = null;
    const kutular = [];
    for (const p of g.p) {
      if (son !== null && p.x - son > p.h * 0.15) { metin += ' '; kutular.push(null); }
      olcer.font = p.font;
      const tam = olcer.measureText(p.str).width || 1;
      for (let i = 0; i < p.str.length; i++) {
        const a = olcer.measureText(p.str.slice(0, i)).width / tam * p.w;
        const b = olcer.measureText(p.str.slice(0, i + 1)).width / tam * p.w;
        metin += p.str[i];
        kutular.push(donukKutu(p, a, b));
      }
      son = p.x + p.w * p.cos;
    }
    return { metin, kutular };
  });
}

// Eğik/dikey yazıda da karakteri saran dik dörtgen.
function donukKutu(p, a, b) {
  const nokta = (u, v) => [p.x + u * p.cos + v * p.sin, p.y + u * p.sin - v * p.cos];
  const n = [nokta(a, -p.h * 0.25), nokta(b, -p.h * 0.25), nokta(a, p.h), nokta(b, p.h)];
  const xs = n.map(q => q[0]), ys = n.map(q => q[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

function otomatikBul(s) {
  const sonuc = [];
  for (const satir of s.satirlar) {
    for (const [a, b] of araliklar(satir.metin, kelimeler())) {
      const k = satir.kutular.slice(a, b).filter(Boolean);
      if (!k.length) continue;
      const x = Math.min(...k.map(q => q.x)), y = Math.min(...k.map(q => q.y));
      const pay = Math.max(...k.map(q => q.h)) * 0.25; // ilk/son harf açıkta kalmasın
      sonuc.push({
        id: `${Math.round(x)}:${Math.round(y)}`,
        x: x - pay, y: y - 1,
        w: Math.max(...k.map(q => q.x + q.w)) - x + pay * 2,
        h: Math.max(...k.map(q => q.y + q.h)) - y + 2
      });
    }
  }
  return sonuc;
}

const kutular = s => [...s.otomatik.filter(k => !s.kaldirilan.has(k.id)), ...s.elle];

// ---- ekran ----
function ciz(s, taslak) {
  const c = s.gorunum.getContext('2d');
  c.drawImage(s.canvas, 0, 0);
  c.fillStyle = 'rgba(0,0,0,.85)';
  c.strokeStyle = '#ff9800';
  c.lineWidth = 2;
  for (const k of [...kutular(s), ...(taslak ? [taslak] : [])]) {
    c.fillRect(k.x, k.y, k.w, k.h);
    c.strokeRect(k.x, k.y, k.w, k.h);
  }
}

function degisti() {
  hazir = [];
  $('sonuc').hidden = true;
  $('sayi').textContent = `${sayfalar.reduce((t, s) => t + kutular(s).length, 0)} alan gizlendi`;
}

function dokunmaBagla(s) {
  const el = s.gorunum;
  let bas = null, taslak = null;
  const yer = e => {
    const r = el.getBoundingClientRect();
    return { x: (e.clientX - r.left) * el.width / r.width, y: (e.clientY - r.top) * el.height / r.height };
  };
  el.onpointerdown = e => { bas = yer(e); if ($('kutuModu').checked) el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => {
    if (!bas || !$('kutuModu').checked) return;
    const p = yer(e);
    taslak = { x: Math.min(bas.x, p.x), y: Math.min(bas.y, p.y), w: Math.abs(p.x - bas.x), h: Math.abs(p.y - bas.y) };
    ciz(s, taslak);
  };
  el.onpointercancel = () => { bas = taslak = null; ciz(s); };
  el.onpointerup = e => {
    if (!bas) return;
    const p = yer(e);
    if (taslak && taslak.w > 8 && taslak.h > 8) s.elle.push(taslak);
    else if (Math.hypot(p.x - bas.x, p.y - bas.y) < 12) {
      const icinde = k => p.x >= k.x && p.x <= k.x + k.w && p.y >= k.y && p.y <= k.y + k.h;
      const i = s.elle.findIndex(icinde);
      if (i >= 0) s.elle.splice(i, 1);
      else s.otomatik.filter(icinde).forEach(k => s.kaldirilan.add(k.id));
    }
    bas = taslak = null;
    ciz(s);
    degisti();
  };
}
$('kutuModu').onchange = e => $('sayfalar').classList.toggle('cizim', e.target.checked);

function sayfaEkle(canvas, ptEn, ptBoy, satirlar) {
  const gorunum = document.createElement('canvas');
  gorunum.width = canvas.width;
  gorunum.height = canvas.height;
  const s = { canvas, gorunum, ptEn, ptBoy, satirlar, elle: [], kaldirilan: new Set() };
  s.otomatik = otomatikBul(s);
  sayfalar.push(s);
  $('sayfalar').append(gorunum);
  ciz(s);
  dokunmaBagla(s);
}

const tuval = (en, boy) => Object.assign(document.createElement('canvas'), { width: en, height: boy });

// ---- dosya açma ----
async function pdfAc(dosya) {
  const gorev = pdfjs.getDocument({
    data: new Uint8Array(await dosya.arrayBuffer()),
    cMapUrl: './vendor/cmaps/', cMapPacked: true,
    standardFontDataUrl: './vendor/standard_fonts/'
  });
  gorev.onPassword = (devam, neden) => {
    const sifre = prompt(neden === 2 ? 'Şifre yanlış. PDF şifresi:' : 'PDF şifresi:');
    if (sifre === null) gorev.destroy();
    else devam(sifre);
  };
  const pdf = await gorev.promise;
  for (let n = 1; n <= pdf.numPages; n++) {
    const sayfa = await pdf.getPage(n);
    const bir = sayfa.getViewport({ scale: 1 });
    const vp = sayfa.getViewport({ scale: Math.min(2.5, 1600 / bir.width) });
    const c = tuval(Math.round(vp.width), Math.round(vp.height));
    await sayfa.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    const metin = await sayfa.getTextContent();
    sayfaEkle(c, +bir.width.toFixed(2), +bir.height.toFixed(2), satirlaraAyir(metin, vp));
  }
  await gorev.destroy();
}

async function resimAc(dosya) {
  const bmp = await createImageBitmap(dosya);
  const oran = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = tuval(Math.round(bmp.width * oran), Math.round(bmp.height * oran));
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height);
  sayfaEkle(c, c.width, c.height, []);
}

async function ac(dosya) {
  if (!dosya) return;
  sayfalar = [];
  $('sayfalar').textContent = '';
  $('calisma').hidden = true;
  $('maskeSec').hidden = false;
  pdfMi = dosya.type === 'application/pdf' || /\.pdf$/i.test(dosya.name);
  bildir('Açılıyor…');
  try {
    await (pdfMi ? pdfAc(dosya) : resimAc(dosya));
  } catch (h) {
    console.error(h);
    sayfalar = [];
    $('sayfalar').textContent = '';
    bildir('Dosya açılamadı');
    return;
  }
  $('bildirim').hidden = true;
  $('calisma').hidden = false;
  $('maskeSec').hidden = true;
  const metinVar = sayfalar.some(s => s.satirlar.length);
  $('uyari').textContent = metinVar
    ? 'Otomatik bulma her şeyi yakalamayabilir. Her sayfayı kontrol et; logo, karekod ve barkodu elle kapat.'
    : 'Bu dosyada okunabilir yazı yok: gizlenecek yerleri "Kutu çiz" ile elle kapat.';
  degisti();
  ekstre = APK && metinVar
    ? ekstreOku(sayfalar.flatMap(s => s.satirlar.map(r => ({ metin: r.metin, parcalar: parcala(r) }))))
    : null;
  if (ekstre && !(ekstre.tarih && ekstre.islemler.length)) {
    // Sessizce maskelemeye düşmesin: banka tanındı ama satırlar okunamadı.
    $('uyari').textContent = `Bu bir ${ekstre.banka} ekstresi ama satırları okunamadı, harcamalara eklenemedi. Biçimi değişmiş olabilir: maskeli metnini Claude’a gönder. ` + $('uyari').textContent;
    ekstre = null;
  }
  if (ekstre) {
    const ekli = kayitliMi(ekstre), tarih = ekstre.tarih.split('-').reverse().join('.');
    $('secimBaslik').textContent = `${ekstre.banka} ekstresi, ${tarih}`;
    $('zatenVar').hidden = !ekli;
    $('zatenVar').querySelector('span').textContent = 'Bu ekstre zaten ekli, ikinci kez eklenmez. Yeniden eklemek istersen önce “Ekstreler ve tüm satırlar”dan sil.';
    $('secHarcama').disabled = ekli;
  }
  goster(ekstre ? 'secim' : 'maske');
}
goster(APK ? 'harcama' : 'maske');
// Tarayıcı sürümünde kayıt olmadığı için yalnız dosya seçilir.
$('ekle').onclick = () => $('eklePencere').showModal();
$('ekleElden').hidden = !APK;
$('ekleVazgec').onclick = () => $('eklePencere').close();
$('ekleElden').onclick = () => { $('eklePencere').close(); goster('harcama'); eldenSor(); };
$('dosya').onchange = e => { $('eklePencere').close(); ac(e.target.files[0]); e.target.value = ''; };

// ---- çıktı ----
const blobAl = c => new Promise((ok, hata) => c.toBlob(b => b ? ok(b) : hata(new Error('jpeg')), 'image/jpeg', 0.9));

async function karartilmis(s) {
  const c = tuval(s.canvas.width, s.canvas.height);
  const x = c.getContext('2d');
  x.drawImage(s.canvas, 0, 0);
  x.fillStyle = '#000';
  for (const k of kutular(s)) x.fillRect(Math.floor(k.x), Math.floor(k.y), Math.ceil(k.w) + 1, Math.ceil(k.h) + 1);
  return blobAl(c);
}

// Merkezi bir kutunun içinde kalan her karakter █ olur; elle çizilen kutular da geçerli.
function maskeliMetin() {
  return sayfalar.map((s, n) => {
    const ks = kutular(s);
    const satirlar = s.satirlar.map(satir => {
      let cikti = '', bas = null;
      Array.from(satir.metin.split('')).forEach((c, i) => {
        const q = satir.kutular[i];
        if (!q) { cikti += c; return; }
        const mx = q.x + q.w / 2, my = q.y + q.h / 2;
        const gizli = ks.some(k => mx >= k.x && mx <= k.x + k.w && my >= k.y && my <= k.y + k.h);
        // Sütun başlangıçları okuyucu için: bir boşluktan sonraki parçanın x konumu.
        if (bas === null || satir.kutular[i - 1] === null) { bas = Math.round(q.x); cikti += `[${bas}]`; }
        cikti += gizli && c !== ' ' ? '█' : c;
      });
      const ilk = satir.kutular.find(Boolean);
      return `y${Math.round(ilk.y)} ${cikti}`;
    });
    return `== sayfa ${n + 1} (${s.canvas.width}x${s.canvas.height}) ==\n${satirlar.join('\n')}`;
  }).join('\n\n');
}

$('hazirla').onclick = async () => {
  $('hazirla').disabled = true;
  try {
    const tarih = new Date().toISOString().slice(0, 10); // özgün dosya adı kullanılmaz
    const jpegler = [];
    for (const s of sayfalar) jpegler.push(await karartilmis(s));
    if (pdfMi) {
      const veri = [];
      for (let i = 0; i < sayfalar.length; i++) {
        const s = sayfalar[i];
        veri.push({ jpeg: new Uint8Array(await jpegler[i].arrayBuffer()), en: s.canvas.width, boy: s.canvas.height, ptEn: s.ptEn, ptBoy: s.ptBoy });
      }
      hazir = [new File([resimPdf(veri)], `maskeli-${tarih}.pdf`, { type: 'application/pdf' })];
    } else {
      hazir = [new File([jpegler[0]], `maskeli-${tarih}.jpg`, { type: 'image/jpeg' })];
    }
    const metin = pdfMi && sayfalar.some(s => s.satirlar.length) ? maskeliMetin() : '';
    if (metin) hazir.push(new File([metin], `maskeli-${tarih}.txt`, { type: 'text/plain' }));
    $('metinKutu').hidden = !metin;
    $('metin').textContent = metin;
    $('dugmeler').textContent = '';
    for (const f of hazir) {
      const ad = f.type === 'text/plain' ? 'metni' : pdfMi ? 'PDF’i' : 'resmi';
      const paylas = document.createElement('button');
      paylas.append(ikon('gonder'), `Maskeli ${ad} paylaş`);
      paylas.onclick = async () => {
        if (APK) return APK.dosyaPaylas(f.name, f.type, await base64(f)) || bildir('Paylaşılamadı, indir');
        if (!navigator.canShare?.({ files: [f] })) return bildir('Bu cihaz dosya paylaşamıyor, indir');
        try { await navigator.share({ files: [f] }); }
        catch (h) { if (h.name !== 'AbortError') bildir('Paylaşılamadı, indir'); }
      };
      const indir = document.createElement('a');
      indir.append(ikon('indir'), f.name);
      indir.href = URL.createObjectURL(f);
      indir.download = f.name;
      if (APK) indir.onclick = async e => {
        e.preventDefault();
        bildir(APK.dosyaIndir(f.name, f.type, await base64(f)) ? 'İndirilenler klasörüne kaydedildi' : 'Kaydedilemedi');
      };
      $('dugmeler').append(paylas, indir);
    }
    $('sonuc').hidden = false;
    $('sonuc').scrollIntoView({ behavior: 'smooth' });
  } catch (h) {
    console.error(h);
    bildir('Hazırlanamadı');
  } finally {
    $('hazirla').disabled = false;
  }
};

// ---- Paylaş ile gelen dosya ----
async function gelenAl() {
  if (APK) {
    const y = await fetch('./gelen');
    if (y.ok) await ac(await gelenDosya(y));
    return;
  }
  if (!('caches' in window)) return;
  const kutu = await caches.open('param-nerede-gelen');
  const yanit = await kutu.match('./gelen');
  if (!yanit) return;
  await kutu.delete('./gelen');
  await ac(await gelenDosya(yanit));
}
async function gelenDosya(yanit) {
  const blob = await yanit.blob();
  return new File([blob], decodeURIComponent(yanit.headers.get('X-Ad') || 'dosya'), { type: blob.type });
}
window.gelenAl = gelenAl; // APK açıkken yeni dosya paylaşılınca Android çağırır

if (!APK && 'serviceWorker' in navigator) {
  const vardi = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js');
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (vardi) $('yenile').hidden = false; });
}
$('yenileDugme').onclick = () => location.reload();
gelenAl();
