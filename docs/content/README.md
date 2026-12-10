# İçerik hazırlama rehberi (T22)

Bu rehber, 10 yapının Türkçe metnini hazırlayan kişi içindir. Metin önce **taslak** olarak içe aktarılır, sonra yönetici inceleyip yayınlar. Kurallar [AGENTS.md §8](../../AGENTS.md) ile uyumludur.

## 1. Kaynak kuralı

**Kaynaksız bilgi yayınlanmaz.** Sunucu, en az bir kaynağı olmayan yapının yayınlanmasını reddeder; ama asıl denetim yazarın işidir.

Güvenilir kaynaklar:

- **Resmî kurumlar:** Kültür ve Turizm Bakanlığı, Mardin Valiliği ve Belediyesi, Vakıflar Genel Müdürlüğü, koruma kurulu kararları ve tescil belgeleri.
- **Müzeler:** Mardin Müzesi ve diğer resmî müzelerin yayınları ve künyeleri.
- **Akademik kaynaklar:** hakemli dergi makaleleri, üniversite yayınları, doktora ve yüksek lisans tezleri, bilimsel kitaplar.

Güvenilir sayılmayanlar: yazarı belli olmayan bloglar, forumlar, seyahat siteleri, sosyal medya, kaynağı gösterilmeyen vikipedi cümleleri, yapay zekâ çıktısı. Bunlar yalnızca "nereye bakmalı" ipucudur; bilgi güvenilir bir kaynakta doğrulanmadan metne girmez.

Kurallar:

1. Metindeki **her tarih, isim, mimar, ölçü ve olay** en az bir kaynağa bağlanmalı. Bağlayamıyorsan metne yazma.
2. Kaynaklar birbiriyle çelişiyorsa kesin konuşma ("1300'lerde" gibi aralık ver) veya çelişkiyi yönetici notuna yaz.
3. Her kaynak için `title` zorunludur. Elindeyse `author`, `year`, `url` ve `locator` (sayfa veya bölüm) de ekle; yönetici doğrulayabilsin.
4. Aynı kaynağın birden çok sayfasını ayrı kaynak yapma; sayfaları tek `locator` alanında birleştir. Aynı kaynağı iki kez yazarsan içe aktarma hata verir.
5. Uydurma yok. Emin olmadığın bilgi yerine `TODO` bırak; `TODO` içeren dosya yayına gitmemeli.
6. Araştırmayı yapay zekâ yaptıysa `origin` değeri `AI_RESEARCHED`; metni sen yazdın veya düzelttiysen `HUMAN`.

## 2. Sesli okumaya uygun yazım

Metin ekranda okunacak ve sentetik sesle seslendirilecek. Kulakla anlaşılmayan cümle kötü cümledir.

**Uzunluk.** Hedef anlatım 2–3 dakika. Sentetik Türkçe ses dakikada yaklaşık 130–150 kelime okur; yani `body` için **yaklaşık 300–450 kelime**. `summary` 1–2 cümle olsun (yaklaşık 25–40 kelime). Üretilen sesi dinleyip süreyi doğrula, gerekirse kısalt.

**Cümle.**

- Kısa cümle kur: ortalama 12–18 kelime, en çok 25.
- Bir cümlede tek fikir. Uzun ara cümle, parantez ve noktalı virgülden kaçın; ses bunları doğru vurgulayamaz.
- Etken yapıyı tercih et ("Medrese 14. yüzyılda yapıldı" yerine "Artuklu hükümdarı medreseyi yaptırdı", ancak yalnızca kaynak söylüyorsa).
- Parantez içine bilgi gömme; ayrı cümle yap.

**Sayılar ve tarihler.**

- Yıllar rakamla yazılır, tam biçimde: "1385", "'85" değil. Ses "bin üç yüz seksen beş" okur.
- Yüzyıl: "14. yüzyıl" veya "on dördüncü yüzyıl". Roma rakamı (XIV.) kullanma.
- Aralık: "1385 ile 1390 arasında" yaz; "1385-1390" tire ile yazma, ses "eksi" diyebilir.
- Küçük sayıları yazıyla ("üç kapı", "iki avlu"), büyük ölçüleri rakamla yaz ("120 metre"). Birimi açık yaz: "m" yerine "metre".
- Tahmini tarihte "yaklaşık", "sonrasında", "kaynaklara göre" gibi ifadeleri açıkça kullan.

**Kısaltmalardan kaçın.** "vb.", "örn.", "M.Ö.", "M.S.", "Müd.", "St." gibi kısaltmalar yazma; açık yaz ("ve benzeri", "milattan önce"). Rakam + simge de sorunlu: "%20" yerine "yüzde yirmi", "No: 5" yerine "beş numara".

**Özel adlar ve telaffuz.**

- Özel adı her yerde aynı biçimde yaz (ör. hep aynı imla).
- Sesin yanlış okuyabileceği adlar (Süryanice, Arapça, Kürtçe adlar; yabancı kökenli yer adları) için hazırlayan kişi bir **telaffuz notu** düşer. Bu not `body` içine **girmez**; yönetici ve TTS işi için yapı başına ayrı bir not (PR açıklaması veya yöneticiye iletilen liste) olarak verilir. Örnek biçim: `Ad — okunuşu — hece vurgusu`.
- Gerekirse sesin doğru okuması için adı metinde okunuşa yakın yazma kararını yöneticiyle ver; kendi başına imlayı bozma.
- Tırnak, emoji, özel simge ve Markdown süsü kullanma; ses bunları okuyabilir veya atlayabilir.

## 3. Slug kuralları

- Yalnızca **küçük ASCII harf ve rakam**; sözcükler arası tek tire (`^[a-z0-9]+(?:-[a-z0-9]+)*$`).
- **Türkçe karakter yok:** ç→c, ğ→g, ı→i, ö→o, ş→s, ü→u. Örnek: "Kasımiye Medresesi" → `kasimiye-medresesi`.
- Kısa ve açık olsun; "ve", "ın" gibi dolgu sözcükleri atla.
- **Kalıcıdır.** QR kod basıldıktan sonra slug değişirse basılı kodlar bozulur. Basıma gitmeden önce yöneticiyle onayla; sonradan değiştirme.
- Her yapının slug'ı benzersiz olmalı.

## 4. Şablon ve içe aktarma

1. [`sablon.json`](sablon.json) dosyasını `data/places/<slug>.json` olarak kopyala (dosya adı slug ile aynı olsun). Şablonun kendisini `data/places/` içine koyma.
2. Tüm `TODO` alanlarını doldur; sayısal alanlar: `latitude`, `longitude` (ondalık derece; yer imi 0 değeri sahtedir) ve kaynak `year`. Kaynak yılı yoksa `year` satırını sil. Kullanılmayan `url`, `author`, `locator` satırlarını da sil; boş metin bırakma.
3. `category` şunlardan biri: `MOSQUE`, `CHURCH`, `MONASTERY`, `MADRASA`, `MANSION`, `CARAVANSERAI`, `BATH`, `FORTIFICATION`, `MUSEUM`, `OTHER`.
4. `body` Markdown kabul eder ama sesli okuma için düz paragraf kullan.
5. `npm run import` ile doğrula ve aktar. Hata dosya adıyla gösterilir. Alan kuralları: [`data/README.md`](../../data/README.md), şema: [`scripts/import/schema.ts`](../../scripts/import/schema.ts), sahte örnek: [`prisma/seed/ornek-yapi.json`](../../prisma/seed/ornek-yapi.json).

Aktarılan her yapı **taslak** olur. İnceleme, yayınlama ve İngilizce makine çevirisi yöneticiye aittir.

## 5. Fotoğraf kuralları

Her yapının **1 ile 5 arası fotoğrafı** olabilir; yönetim ekranında yapının sayfasındaki "Fotoğraflar" bölümünden eklenir, sıralanır ve kaldırılır. **İlk fotoğraf kapaktır**: kartta ve sayfanın üstünde ilk o görünür. Ziyaretçi yapıyı ilk fotoğraftan tanımazsa kaydırıp diğerlerine bakar; bu yüzden **ilk fotoğrafa yapıyı en kolay tanıtan kareyi koy** (genel görünüm), ayrıntıları (avlu, kapı, mihrap, manzara) sonraya bırak. Sırayı "Yukarı / Aşağı" düğmeleriyle değiştirirsin. Fotoğraf yoksa sitede kemer simgesi görünür; fotoğrafsız yayın sorun değildir.

**Hangi fotoğraf kullanılabilir**

- **Kendi çektiğin** fotoğraf; veya
- **Lisansı uygun** fotoğraf: Creative Commons (CC BY, CC BY-SA, CC0) ya da yazılı izin. Wikimedia Commons'taki lisansı açıkça yazılı fotoğraflar uygundur.
- Kullanılamaz: "internetten buldum" fotoğrafları, Google Görseller sonuçları, lisansı belirsiz görseller, yapay zekâ ile üretilmiş "yapı fotoğrafları" (gerçeği göstermiyorlar), yüzü seçilebilen kişilerin yakın çekimleri.
- Lisans "değişiklik yapmayı yasaklıyorsa" (ND) fotoğraf kullanılamaz: sistem fotoğrafı küçültür ve WebP'ye çevirir. "Ticari kullanım yasak" (NC) lisanslı fotoğraflar da kullanılamaz.

**Wikimedia Commons'tan içe aktarma.** "Fotoğraf ekle" formuna bir `commons.wikimedia.org` dosya sayfası bağlantısı yapıştır (`https://commons.wikimedia.org/wiki/File:...`). Sistem fotoğrafçıyı, lisansı ve dosyayı Commons'tan kendisi okur; **künye ve kaynak bağlantısı otomatik dolar** (`Foto: Ad Soyad, CC BY-SA 4.0, Wikimedia Commons`). Yalnızca **CC0, kamu malı, CC BY ve CC BY-SA** kabul edilir; NC, ND ve lisansı anlaşılamayan dosyalar açık bir uyarıyla reddedilir. Başka bir siteden bağlantı kabul edilmez. **Alt metni yine sen yazarsın.** Commons'taki sayfayı bir kez açıp lisansı gözle doğrulamak yine iyi bir alışkanlıktır.

**Künye (zorunlu).** Fotoğraf künyesiz kaydedilmez. Biçim: `Foto: Ad Soyad, CC BY-SA 4.0` veya kendi fotoğrafın için `Foto: Ad Soyad`. Wikimedia gibi bir sayfadan aldıysan, fotoğrafın sayfasının adresini "Kaynak bağlantısı" alanına yaz (yalnızca `https://`); künye o adrese bağlanır. Lisansın istediği her şey (yazar adı, lisans adı) künyede yazmalı.

**Alt metin (zorunlu, her fotoğraf için ayrı).** Görmeyen ziyaretçilerin ekran okuyucusu fotoğrafın yerine bu metni okur.

- Fotoğrafta **ne göründüğünü** anlat, bir iki cümle: "Taş cepheli caminin kemerli avlusu ve sivri minaresi."
- "Fotoğraf", "resim" ile başlama; okuyucu zaten "görsel" der.
- Yapının adını tekrar etmek zorunda değilsin; ama başka bir yapıyla karışabilecekse yaz.
- **Fotoğrafta görünmeyen bilgi ekleme** (yıl, mimar, tarih). Alt metin de içeriktir: doğrulanmamış bilgi içeremez.
- Aynı yapının fotoğraflarında **farkı** yaz ("avlu", "giriş kapısı", "minare"), hepsine aynı cümleyi kopyalama.
- İngilizcesini yazma; Türkçe metin yayındaysa otomatik çevrilir ve "makine çevirisi" etiketi taşır.

**Dosya.** JPEG, PNG veya WebP, en fazla 4 MB. Sistem fotoğrafı 1600 piksel genişliğe küçültür, WebP'ye çevirir ve **konum dahil tüm EXIF bilgisini siler**; yine de fotoğrafın kendisinde (tabela, kimlik, araç plakası) kişisel bilgi görünmesin.

## 6. Teslimden önce kontrol listesi

- [ ] Her bilgi bir kaynağa bağlı; en az bir kaynak var.
- [ ] Dosyada `TODO` veya `Lorem ipsum` kalmadı.
- [ ] `body` yaklaşık 300–450 kelime; cümleler kısa.
- [ ] Kısaltma, parantez ve tire aralığı yok; sayı ve tarihler okunabilir yazılmış.
- [ ] Zor özel adların telaffuz notu hazır.
- [ ] Slug kuralına uygun ve onaylı.
- [ ] Koordinat gerçek bir yerden alınmış (harita üzerinde kontrol edildi).
- [ ] `npm run import` hatasız çalıştı.
- [ ] Fotoğraf eklendiyse: kendi fotoğrafın ya da lisansı uygun; künye yazılı; alt metin fotoğrafta görünenleri anlatıyor.

## 7. Yayındaki sayfaları denetleme

`npm run site:check` canlı sitenin sitemap dosyasından yayımlanan yapıları bulur ve giriş yapmadan her birinin TR ve EN sayfasını denetler. Başka bir siteyi denetlemek için komutu çalıştırmadan önce `SITE_URL` ortam değişkenini ayarla. PowerShell örneği:

```powershell
$env:SITE_URL = "http://localhost:3001"
npm run site:check
```

Komut terminale tablo basar ve [site-check.md](site-check.md) dosyasını günceller. Sayfa, dil kontrolü, ses, kaynak listesi veya QR yönlendirmesi hatalarında komut 1 döndürür. Kapak fotoğrafı eksikse tabloda `yok` görünür. Türkçe özet varsa İngilizce özet de beklenir. İngilizce metinler, yayın sırasında kullanılan Türkçe metin kontrolünden geçirilir.
