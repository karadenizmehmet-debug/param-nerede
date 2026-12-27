// Dönem hesabı. Aylar 'YYYY-MM'. DOM'a dokunmaz.
export const DONEMLER = { 1: '1 ay', 3: '3 ay', 6: '6 ay', 12: '12 ay', tum: 'Tümü' };

export function kaydir(ay, n) {
  const [y, a] = ay.split('-').map(Number);
  const t = y * 12 + a - 1 + n;
  return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`;
}

// 3/6/12 ay: seçili ayda biten son aylar. Tümü: sınırsız.
export function aralik(ay, donem) {
  if (donem === 'tum') return ['0000-01', '9999-12'];
  return [kaydir(ay, 1 - Number(donem)), ay];
}

// Kaydı olan önceki/sonraki döneme geçiş; yoksa null. aylar sıralı olmalı.
export function komsu(aylar, ay, donem, yon) {
  const [bas, son] = aralik(ay, donem);
  if (yon < 0) return aylar.filter(a => a < bas).at(-1) ?? null;
  const sonraki = aylar.find(a => a > son);
  if (!sonraki) return null;
  const hedef = kaydir(son, Number(donem)), enSon = aylar.at(-1);
  const uc = hedef < enSon ? hedef : enSon;
  return uc > sonraki ? uc : sonraki;
}

// Ekstreler ay ortasında kesilir; ay adı yerine kapsanan günler yazılır: "15 Kas – 15 Ara 2026".
// Önceki ekstre yüklü değilse başlangıç, kesim gününün bir ay öncesi sayılır.
export function donemAdi(tarihler, bas, son) {
  const sirali = [...tarihler].sort(), sonGun = m => sirali.filter(t => t.startsWith(m)).at(-1);
  // Ekstresi henüz gelmemiş ayda son bilinen kesim günü kullanılır.
  const bitis = sonGun(son) ?? `${son}-${String(Math.min(28, Number(sirali.at(-1).slice(8)))).padStart(2, '0')}`, once = kaydir(bas, -1);
  const baslangic = sonGun(once) ?? `${once}-${String(Math.min(28, Number(bitis.slice(8)))).padStart(2, '0')}`;
  const yaz = (t, yil) => new Date(t + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', ...(yil && { year: 'numeric' }) });
  return `${yaz(baslangic, baslangic.slice(0, 4) !== bitis.slice(0, 4))} – ${yaz(bitis, true)}`;
}
