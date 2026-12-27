# Param Nereye Gidiyor? — Tasarım

Android APK (web arayüzünü saran WebView); aynı kod GitHub Pages'te PWA olarak da çalışır.
APK kendi deposunu kullandığı için github.io ortak depolama sorunu APK'da yoktur; harcama verisi yalnız APK'da tutulacak. Veri cihazda kalır, sunucuya gönderilmez. Gerçek ekstre repoya girmez.

## Sıra
- v0.1: PDF/fotoğraf al (Paylaş veya Dosya seç), maskele, geri paylaş.
- v0.2: APK.
- v0.3: Enpara kredi kartı okuyucusu, önizleme ve onay, aylık liste, çift yükleme engeli, Google yedeği + şifreli yedek dosyası.
- v0.6: VakıfBank kredi kartı okuyucusu.
- Sonra: üçüncü banka; kategori (düzeltmeyi hatırlar), nakit ekleme, bütçe, taksit, abonelik/fatura,
  çift yükleme engeli, kart borcu ve transferleri harcamadan ayırma, yedek/geri yükleme.

## Maskeleme (v0.1)
Yaklaşımlar: (1) yalnız resim: güvenli, okuyucu geliştirmeye yaramaz. (2) yalnız metin: fotoğrafta çalışmaz.
(3) ikisi birden: **seçildi**. Ayrı uygulama yerine Param Nerede içinde bir ekran.

- Çıktı 1: karartma işlenmiş, yalnız resimden oluşan PDF (fotoğrafta JPEG).
- Çıktı 2 (yalnız PDF): maskelenmiş metin + satır konumları (.txt).
- Otomatik: TC no, kart no, IBAN, telefon, e-posta, 8+ haneli numara, kullanıcının yazdığı kelimeler.
- Elle: kutu çiz; kutuya dokunup kaldır. Otomatik bulma garanti değildir, önizleme şart.

## Harcama kaydı (v0.3)
- Kayıt APK özel klasöründe `veri.json`; tutarlar kuruş (tam sayı).
- Ay = ekstre tarihinin ayı. Taksitte yalnız o ekstreye yansıyan taksit sayılır.
- Kart borcu ödemesi sayılmaz, iade düşülür; kullanıcı önizlemede değiştirebilir.
- Denetim: önceki bakiye + tüm satırlar = ekstre borcu. Tutmazsa önizleme uyarır.
- Google yedeği: yalnız `veri.json`, yalnız uçtan uca şifreleme varsa.
- Kategori (v0.4): kayda yazılmaz, iş yeri adından hesaplanır (`kategori.js`); kullanıcı düzeltmesi `veri.kurallar` içinde, iş yeri bazında ve önceliklidir.
- Dönem (v0.8): 1/3/6/12 ay seçili ayda biter, Tümü sınırsız (`donem.js`). Aylık ortalama görünümü yalnız ekstresi kayıtlı aylara bölünür.
- Kullanıcı kategorileri (v0.8): `veri.kategoriler`; silinince o kategoriye bağlı düzeltmeler de silinir, harcamalar hazır kategorisine döner.
- Görünüm (v0.7): toplamın altındaki şerit kategorilere bölünüşü gösterir; kategori renkleri banknot tonlarından, şeritte ve listede aynıdır. Ana işlemler altta. Yazı tipi Red Hat (OFL), simgeler Lucide (ISC); ikisi de uygulamanın içinde.
- Güncelleme (v0.8): `Guncelleyici.java` Release'teki `surum.json`'a bakar, APK'yı indirip SHA-256 ile doğrular, dokununca kurar. İnternet izni bu yüzden eklendi; WebView ağa kapalı, başka ağ kodu olmadığını CI denetler.
- Yedek (v0.9): asıl yedek Google (otomatik); `YedekAjani` son alındığı anı not eder, ekranda gösterilir. Yedek dosyası şifre yerine 3x3 desenle kilitlenir (kullanıcı isteği). Desen şifreden zayıftır; dosya kişinin kendi Drive'ında durmalı.
- İade (v0.10): `iade.js` iadeyi aynı banka + iş yerindeki önceki alışverişle eşleştirir (kısmi iade ve taksit dahil), alışverişin netinden düşer. Eşleşmeyen iade toplamı değiştirmez. Bu yüzden aylık toplam ekstre borcundan farklı olabilir.
- Yerleşim (v0.10): kategori sırası bütün kayıtlara göre sabittir; boş kategori soluk kalır, satır kaymaz.
- v0.11: Tutar biçimi 1.234,56 ve 1,234.56 okunur. Aynı ekstre ikinci kez eklenmez (yeniden eklemek için önce silinir). "Yüklü ekstreler" ay x banka çizelgesidir. Tanınan ama okunamayan ekstre kullanıcıya bildirilir.
- v0.12: Kıyas, tüm zamanların aylık ortalamasınadır (bakılan ay dahil, yalnız ekstresi olan aylar). 1 ay ve ortalama görünümünde gösterilir. Düşük yeşil aşağı ok, yüksek kırmızı yukarı ok.
- v0.12.1: Dönem başlığı ay adı yerine ekstrenin kapsadığı günleri yazar. Gruplama yine ekstre ayına göredir (taksitlerin işlem tarihi eski olduğu için takvim ayına bölünmez).
- v0.13: Elden harcama (`elden.js`, `veri.elden`): tek sefer veya her ay (2-60). Günü gelen ödemeler kendiliğinden sayılır; kesim gününden sonrakiler sonraki ekstre ayına yazılır. Ortalama ve kıyas yalnız ekstresi yüklü aylardan hesaplanır.
- v0.14: Kategoriye dokununca ayrıntı ekranı açılır (ay ay çubuk grafik, ortalama çizgisi, özet sayılar, en çok harcanan yerler, liste); grafik düğmesi aynısını bütün harcamalar için açar. Android geri tuşunu `window.geri` karşılar.
- v0.15: Elden kayıtta fiyat değişikliği `zamlar: [{n, tutar}]` ile yalnız seçilen ödemeden sonrasını etkiler; süre "Son ödeme" seçilerek kısalır veya uzar.
- v0.15.2: Bir iade birkaç alışverişi birden kapsayabilir (önce toplamı tam tutan 2-4 alışveriş, yoksa en yakınlardan başlayarak). İş yeri adı yalnız benziyorsa tutar birebir tutmalı. Eşleşmeyen iadelerin toplamı İadeler bölümünde yazar; ekstre borcu ile aradaki fark budur.
- v0.15.3: "Yüklü ekstreler" çizelgesinde her ekstrenin borcu yazar (bankadaki tutarla karşılaştırmak için).
- v0.15.4: VakıfBank taksitin son ayında "Son Taksit" yazar; bu satırlar da okunur.
- v0.16: "En çok harcanan yerler"de iş yerine dokununca o yerdeki bütün ödemeler (tüm zamanlar, yeniden eskiye) açılır.
- v0.17: Ayrıntı ekranında iş yeri ve harcama listeleri birleşti: iş yerine göre, seçili döneme (veya "Tüm zamanlar"a) ait; kategori açılan satırdan değişir. Sıralama (Varsayılan, Yüksekten düşüğe, Alfabetik) iki ekranda ortak ve hatırlanır (`pn_sira`). Varsayılan: kategorilerde sabit sıra, iş yerlerinde en yeni önce.
- v0.17.1: İş yeri anahtarında noktalama ayraç sayılır ("X *Y" = "X Y"); eski biçimde kayıtlı kategori düzeltmeleri okunmaya devam eder.
- v0.17.2: Dönem bütün kayıtları kapsıyorsa "Bu dönem / Tüm zamanlar" seçimi gizlenir.
- v0.18: "Nereden kısabilirim?" ekranı (`oneri.js`): son 6 tam ekstre ayına sabit kurallarla bakar (yeme içme, internet alışverişi, artan kategori, abonelik, zam, sık market, küçük harcama, taksit payı, faiz). Ağ ve yapay zekâ yok. Gelir bilinmediği için "çok/az" yargısı vermez.
