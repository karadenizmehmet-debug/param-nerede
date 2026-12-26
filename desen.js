// Android'deki gibi 3x3 desen kilidi. Sonuç: "0-1-2-5" gibi nokta sırası; vazgeçilirse null.
const $ = id => document.getElementById(id);

const EN_AZ = 4;
const merkez = n => [50 + (n % 3) * 100, 50 + Math.floor(n / 3) * 100];

// İki noktanın tam ortasında atlanan nokta varsa onu da ekler (Android davranışı).
export function noktaEkle(sira, n) {
  if (sira.includes(n)) return sira;
  const yeni = [...sira];
  if (sira.length) {
    const a = sira.at(-1), [ax, ay, bx, by] = [a % 3, Math.floor(a / 3), n % 3, Math.floor(n / 3)];
    if ((ax + bx) % 2 === 0 && (ay + by) % 2 === 0) {
      const orta = (ay + by) / 2 * 3 + (ax + bx) / 2;
      if (!yeni.includes(orta)) yeni.push(orta);
    }
  }
  yeni.push(n);
  return yeni;
}

// tekrar: yedek alırken desen iki kez istenir.
export function desenSor(baslik, tekrar) {
  const pencere = $('desenPencere'), alan = $('desenAlan'), cizgi = $('desenCizgi'), noktalar = [...alan.querySelectorAll('circle')];
  let ilk = null, sira = [], ciziyor = false;
  $('desenBaslik').textContent = baslik;
  const yaz = m => { $('desenMesaj').textContent = m; };
  yaz(tekrar ? 'En az 4 noktayı birleştir.' : 'Yedeği alırken çizdiğin deseni çiz.');

  const ciz = uc => {
    noktalar.forEach((c, i) => c.classList.toggle('dolu', sira.includes(i)));
    cizgi.setAttribute('points', [...sira.map(merkez), ...(uc ? [uc] : [])].map(p => p.join()).join(' '));
  };
  const yer = e => {
    const r = alan.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * 300, (e.clientY - r.top) / r.height * 300];
  };
  const dokun = p => {
    const n = noktalar.findIndex((_, i) => Math.hypot(merkez(i)[0] - p[0], merkez(i)[1] - p[1]) < 34);
    if (n >= 0) sira = noktaEkle(sira, n);
    ciz(p);
  };

  return new Promise(coz => {
    const bitir = s => {
      pencere.onclose = null;
      pencere.close();
      sira = [];
      ciz();
      coz(s);
    };
    alan.onpointerdown = e => { alan.setPointerCapture(e.pointerId); ciziyor = true; sira = []; dokun(yer(e)); };
    alan.onpointermove = e => { // hızlı çizimde aradaki noktalar kaçmasın
      if (ciziyor) for (const k of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) dokun(yer(k));
    };
    alan.onpointercancel = () => { ciziyor = false; sira = []; ciz(); };
    alan.onpointerup = () => {
      if (!ciziyor) return;
      ciziyor = false;
      const s = sira.join('-'), kisa = sira.length < EN_AZ;
      sira = [];
      ciz();
      if (kisa) return yaz('Çok kısa. En az 4 noktayı birleştir.');
      if (!tekrar) return bitir(s);
      if (ilk === null) { ilk = s; return yaz('Aynı deseni bir kez daha çiz.'); }
      if (ilk === s) return bitir(s);
      ilk = null;
      yaz('Desenler aynı değil. Baştan çiz.');
    };
    pencere.onclose = () => { sira = []; ciz(); coz(null); };
    $('desenVazgec').onclick = () => bitir(null);
    ciz();
    pencere.showModal();
  });
}
