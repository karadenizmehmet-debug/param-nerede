export const APK = window.Android; // yalnız Android uygulamasında dolu
export const $ = id => document.getElementById(id);

export function bildir(metin) {
  const b = $('bildirim');
  b.textContent = metin;
  b.hidden = false;
  clearTimeout(bildir.t);
  bildir.t = setTimeout(() => { b.hidden = true; }, 3500);
}

export const base64 = f => new Promise((ok, hata) => {
  const r = new FileReader();
  r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
  r.onerror = () => hata(r.error);
  r.readAsDataURL(f);
});
