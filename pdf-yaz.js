// JPEG sayfalardan yalnız resim içeren PDF üretir (metin katmanı ve üst veri yok).
export function resimPdf(sayfalar) { // [{jpeg: Uint8Array, en, boy, ptEn, ptBoy}]
  const enc = new TextEncoder();
  const parca = [], konum = [];
  let boyut = 0;
  const yaz = v => { const b = typeof v === 'string' ? enc.encode(v) : v; parca.push(b); boyut += b.length; };
  const nesne = (no, ...icerik) => { konum[no] = boyut; yaz(`${no} 0 obj\n`); icerik.forEach(yaz); yaz('\nendobj\n'); };

  yaz('%PDF-1.4\n');
  nesne(1, '<< /Type /Catalog /Pages 2 0 R >>');
  nesne(2, `<< /Type /Pages /Count ${sayfalar.length} /Kids [${sayfalar.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  sayfalar.forEach((s, i) => {
    const n = 3 + i * 3;
    const ciz = `q ${s.ptEn} 0 0 ${s.ptBoy} 0 0 cm /R Do Q`;
    nesne(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${s.ptEn} ${s.ptBoy}] /Resources << /XObject << /R ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    nesne(n + 1, `<< /Length ${ciz.length} >>\nstream\n${ciz}\nendstream`);
    nesne(n + 2, `<< /Type /XObject /Subtype /Image /Width ${s.en} /Height ${s.boy} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${s.jpeg.length} >>\nstream\n`, s.jpeg, '\nendstream');
  });
  const xref = boyut, adet = 3 + sayfalar.length * 3;
  yaz(`xref\n0 ${adet}\n0000000000 65535 f \n`);
  for (let i = 1; i < adet; i++) yaz(`${String(konum[i]).padStart(10, '0')} 00000 n \n`);
  yaz(`trailer\n<< /Size ${adet} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parca, { type: 'application/pdf' });
}
