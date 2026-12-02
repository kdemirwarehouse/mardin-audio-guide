# İçerik aktarımı

Her `data/places/*.json` dosyası tek bir yapıyı tanımlar. Dosyalar UTF-8 ve JSON biçiminde olmalıdır. [Zod şeması](../scripts/import/schema.ts) alanları denetler.

| Alan | Kural |
| --- | --- |
| `slug` | Zorunlu. Küçük ASCII harf ve rakam grupları, aralarında tek tire. QR kodu basıldıktan sonra sabit kalmalı. |
| `category` | Zorunlu. `MOSQUE`, `CHURCH`, `MONASTERY`, `MADRASA`, `MANSION`, `CARAVANSERAI`, `BATH`, `FORTIFICATION`, `MUSEUM` veya `OTHER`. |
| `latitude`, `longitude` | Zorunlu. Ondalık derece cinsinden JSON sayısı. Enlem −90 ile 90, boylam −180 ile 180 arasında olmalı. |
| `origin` | Zorunlu. Araştırmayı AI yaptıysa `AI_RESEARCHED`, metni insan yazdı veya düzenlediyse `HUMAN`. |
| `tr.title`, `tr.summary`, `tr.body`, `tr.period` | Zorunlu, boş olmayan Türkçe metinler. `body` Markdown kabul eder. |
| `sources` | En az bir kaynak. Her kaynağın boş olmayan bir `title` alanı olmalı. |
| `sources[].url`, `author`, `year`, `locator` | İsteğe bağlı. URL mutlak HTTP(S) adresi, yıl 32 bit tamsayı, yazar ve konum boş olmayan metindir. Konum için sayfa veya bölüm verilebilir. Aynı kaynağa ait konumları tek `locator` alanında birleştirin. |

[Dev seed dosyası](../prisma/seed/ornek-yapi.json) formatı sahte içerikle gösterir. Bu dosyayı `data/places/` içine kopyalamayın.

## Komutlar

`.env.local` içindeki `DATABASE_URL` hedef veritabanını belirler. Hedefte Prisma migration’ları uygulanmış olmalıdır.

- `npm run import` aktarım klasöründeki JSON dosyalarını okur. İlk veritabanı yazımından önce bütün dosyaları doğrular. Hatalarda dosya adı gösterilir.
- `npm run import -- --force` yayındaki (`PUBLISHED`) veya incelemedeki (`IN_REVIEW`) Türkçe metinleri de günceller ve `DRAFT` durumuna alır. Yayın ve onay bilgilerini temizler, durum geçişini `ContentStatusEvent` geçmişine `import-cli` adıyla kaydeder ve yayından veya incelemeden çıkarılan yapıların slug’larını uyarı olarak yazar. Yayından kaldırma, yayındaki çevirileri de taslağa alır.
- `npm run db:seed` yalnızca sahte örneği yükler. Komutu geliştirme veritabanına karşı çalıştırın.

Varsayılan aktarım, Türkçe metni `PUBLISHED` veya `IN_REVIEW` olan yapıların tümünü olduğu gibi bırakır ve özetin sonunda her birini `yayında/incelemede olduğu için atlandı: <slug>` biçiminde listeler.

Yeni kayıtlar taslak olarak eklenir. Aktarılan mevcut kayıtlarda yapı ve Türkçe metin güncellenir, kaynakların mevcut bağlantıları yeniden kullanılır ve dosyadan çıkarılan kaynakların bağlantıları kaldırılır. Her yapı, metni, kaynakları ve varsa durum geçişiyle tek işlemde kaydedilir. İnceleme ve yayınlama yöneticiye aittir.
