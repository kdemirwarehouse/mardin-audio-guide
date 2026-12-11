# Yayına çıkış listesi (T30)

Son güncelleme: 2026-12-11. Durum: **10 yapıdan 5'i yayında, fotoğraflar tamam, hiçbir yapının sesi yok.**
Tik (✅) = teknik olarak hazır, kimsenin yapacağı bir şey yok. Kutu (☐) = sizde kalan iş.

## Teknik olarak hazır

- ✅ **Canlı site ve yönetim paneli** (T21): production adresi açık, GitHub girişi ve e-posta izin listesi çalışıyor (`docs/deploy.md`).
- ✅ **Yayın kuralı sunucuda** (§8): kaynağı olmayan metin yayınlanamaz; yalnızca yönetici yayınlar.
- ✅ **İngilizce otomatik çeviri** — başlık, dönem, özet, metin ve fotoğraf açıklamaları dahil (T18, T29); "Makine çevirisi" etiketi her zaman görünür.
- ✅ **Fotoğraf galerisi ve Wikimedia Commons içe aktarma** (T26, T27); fotoğraflar çevrimdışı kaydedilir.
- ✅ **Sitemap** (`/sitemap.xml`) yayın ve geri çekme anında yenilenir (T28).
- ✅ **QR kodları ve baskı sayfası**: Yönetim → *QR etiketleri*.
- ✅ **Toplu ses üretimi**: Yönetim → *Eksik sesler* (`/admin/audio`). Sağlayıcı ayarlanınca çalışır; var olan sese dokunmaz.
- ✅ **Eski kapak sütunları silindi** (migration `20261211100000_drop_legacy_cover_columns`); fotoğraflı yapıların çevirisi "eskimiş" sayılmaz.
- ✅ Elle MP3 yükleme her zaman çalışır (sağlayıcı olmadan da).

## Sizde kalanlar

### ☐ 1. Ses sağlayıcısını seçin (T15c)
1. `npm run tts:samples` ile aynı metni sağlayıcılara okutun, `tts-samples/` içindeki dosyaları dinleyin (`docs/tts/README.md`).
2. `docs/tts/comparison.md` tablosunu doldurun, "Karar" bölümüne seçimi yazın.
3. Bana kararı söyleyin; ADR-020'nin altına işlerim. OpenAI seçilirse ek kod gerekmez; başka sağlayıcı için yeni bir görev açılır.

### ☐ 2. Vercel'de ses ayarını girin
1. Vercel → proje → **Settings → Environment Variables** → **Production**: `TTS_PROVIDER=openai`, `TTS_API_KEY=<anahtar>`.
   Anahtarı yalnızca Vercel'e yapıştırın; sohbete veya depoya yazmayın. Sağlayıcı panelinde bu anahtara harcama sınırı koyun.
2. Maliyet tahmini görmek için `TTS_PRICE_PER_1K_CHARS_USD` ekleyin (sağlayıcının fiyat sayfasından, 1000 karakter başına dolar).
3. **Deployments → Redeploy**. Sonra `/admin/audio` açılıp "Ses sağlayıcısı: …" yazmalı (kırmızı/turuncu uyarı kalmamalı).

### ☐ 3. Sesleri üretin
1. `/admin/audio` → listede TR ve EN satırlarını görün → tahmini maliyeti okuyun → onay kutusunu işaretleyip **Eksik sesleri üret**.
2. Hata veren satır olursa yanında nedeni yazar; diğerleri devam eder. **Hatalıları tekrar dene** ile yeniden deneyin.
3. Önce tek bir yapıyla deneyin (diğerlerinin işaretini kaldırın), faturadan gerçek tutarı görün, sonra kalanı üretin. Birkaç sesi dinleyip beğenmezseniz "Sesi olanlar" bölümünden seçip yeniden üretin.

### ☐ 4. Kalan 5 yapıyı yayınlayın
1. Yönetim → *Yapılar* → yeni yapı: Türkçe metin + en az bir kaynak girin (kaynaksız yayınlanmaz).
2. Fotoğraf ekleyin (Commons bağlantısı veya dosya), açıklama ve künyeyi kontrol edin (`docs/content/README.md`).
3. Metni doğruladıktan sonra **Yayınla**; İngilizce kendiliğinden gelir. Ardından `/admin/audio` ile sesini üretin.

### ☐ 5. QR baskı testi
1. Yönetim → *QR etiketleri* → **Baskı sayfasını indir**; gerçek kâğıda, gerçek boyutta bir deneme baskısı alın.
2. En az iki farklı telefonla, gölgede ve parlak ışıkta tarayın; her biri `https://<alan-adı>/p/<slug>` açmalı (önizleme veya localhost adresi değil).
3. Etiket malzemesini (kâğıt, laminasyon, yapışkan) dış mekân koşuluna göre seçin; sonra tüm yapıların etiketini basın.

### ☐ 6. Mardin'de gerçek telefonla saha testi
1. Bir yapının önünde QR'ı okutun; sayfa açılıyor mu, ses çalıyor mu, sayfa Türkçe/İngilizce doğru mu (mobil veride deneyin, Wi-Fi'siz).
2. "Çevrimdışı kaydet"i evde bir kez çalıştırın, uçak modunda sayfa ve sesin açıldığını görün.
3. Bulduğunuz her sorunu yapı adıyla not edin ve bana iletin (ekran görüntüsü yardımcı olur).

### ☐ 7. Sitemap'i Search Console'a bildirin
1. <https://search.google.com/search-console> → mülk ekleyin (alan adı veya URL öneki) → sahipliği doğrulayın (DNS TXT kaydı en kolayıdır).
2. Sol menü **Sitemaps** → `sitemap.xml` yazıp gönderin; durum "Başarılı" olmalı.
3. Birkaç gün sonra **Sayfalar** raporunda yapıların dizine girdiğini kontrol edin.

## Son kontrol
- ☐ 10 yapı yayında, her birinin TR ve EN sesi var ve çalıyor.
- ☐ `docs/deploy.md` §7 kontrol listesi baştan sona işaretli.
- ☐ T22 kabul ölçütü (PRODUCT.md başarı ölçütleri) karşılandı → `docs/ROADMAP.md` T22 `done`.
