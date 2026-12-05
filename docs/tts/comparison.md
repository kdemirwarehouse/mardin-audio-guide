# Türkçe ses sağlayıcı karşılaştırması (T15b)

Bu sayfayı **siz** doldurursunuz; kodun hiçbir yeri bir sağlayıcıyı sizin yerinize seçmez. Boş hücre = henüz ölçülmedi.
Hazırlık ve komutlar: [`README.md`](./README.md).

## 1. Dinleme yöntemi (kör test)

1. `npm run tts:samples` (OpenAI için `.env.local`'e `TTS_PROVIDER=openai` ve `TTS_API_KEY`) ve VoxCPM2 defterini çalıştırın.
   İkisi de aynı 3 yer tutucu paragrafı okur (`src/lib/tts/samples/paragraphs.ts`; defterde `TR_METIN`).
2. Dosyaları `A-1.mp3`, `A-2.mp3`, `A-3.mp3`, `B-1.mp3`… diye yeniden adlandırın; hangi harfin hangi sağlayıcı olduğunu
   başka bir yere yazın ve **puanlamadan önce bakmayın**. (Mock sessizdir, teste girmez.)
3. Aynı ses düzeyinde, kulaklıkla dinleyin; mümkünse bir başka kişiye de dinletin. Her paragrafı en az iki kez dinleyin.
4. Puan: **1** = kullanılamaz, **2** = zayıf, **3** = idare eder, **4** = iyi, **5** = beklentimin üstünde.
   Notlara duyduğunuzu yazın (ör. "ğ'leri yutuyor", "soru cümlesinde ton düşmüyor").

Paragraflar neyi sınar:

| Paragraf | Sınadığı |
|---|---|
| 1 | Düz anlatım; ç ğ ı İ ö ş ü |
| 2 | Sayılar (12, 3, 2), ekli sözcükler (Yapı'nın), soru cümlesi, ünlem, yabancı sözcük (Lorem ipsum) |
| 3 | Uzun cümle, noktalama, nefes ve vurgu, sakin hikâye anlatımı |

## 2. Puan tablosu (1–5)

| Ölçüt | VoxCPM2 (Colab, kendi sesimle klon) | OpenAI `gpt-audio-1.5` (ses: ___) | Google veya Azure (isteğe bağlı: ______) |
|---|---|---|---|
| Doğallık (insana benzerlik) | | | |
| Türkçe telaffuz (ç ğ ı İ ö ş ü, ekler) | | | |
| Sayıların okunuşu (12, 3, 2) | | | |
| Vurgu ve tonlama (soru, ünlem, virgül) | | | |
| Uzun cümlede nefes / akış | | | |
| Metne sadakat (eksik, fazla, değişen sözcük var mı?) | | | |
| İngilizce kalitesi (aynı ses/sağlayıcıyla EN) | | | |
| Tutarlılık (aynı metni iki kez üretince fark) | | | |
| **Toplam / genel izlenim** | | | |

Notlar (her sütun için duyduğunuz somut sorunlar):

- VoxCPM2:
- OpenAI:
- Google / Azure:

## 3. Pratik ölçütler

| Ölçüt | VoxCPM2 | OpenAI `gpt-audio-1.5` | Google veya Azure |
|---|---|---|---|
| **Maliyet** | Model ücretsiz (Apache-2.0); Colab ücretsiz T4 kotalıdır, ücretsiz kullanım garanti değildir. Gerçek maliyet: ______ | Ses çıkışı **64 $/1M token**, metin girişi 2,5 $/1M token ([model sayfası](https://developers.openai.com/api/docs/models/gpt-audio-1.5), 2026-12-05). `tts:samples` sonrası OpenAI panelindeki kullanımdan gerçek 1 dk ses maliyeti: ______ | (güncel fiyat sayfasından doldurun, tarihini yazın): ______ |
| **Üretim süresi** (3 paragraf ≈ 930 karakter; `manifest.json` / defter çıktısı) | ______ sn (Colab T4) | ______ sn | ______ sn |
| **Tahmini bir yapı için süre** (≈ 1 500 karakter) | | | |
| **Çıktı biçimi / boyut** | Defter 96 kb/s mono MP3; 4 MB sınırı için kontrol var | API doğrudan MP3 verir; birleştirilir | |
| **Lisans / kullanım koşulları** | Kod + ağırlık **Apache-2.0**, ticari kullanım serbest; taklit/dolandırıcılık/dezenformasyon yasak ([README](https://raw.githubusercontent.com/OpenBMB/VoxCPM/HEAD/README.md)) | OpenAI API koşulları; üretilen sesin kullanımı için güncel koşulları kontrol edin: ______ | ______ |
| **Ses klonlama / sabit "marka sesi"** | Evet (referans ses; **izin şart**) | Hazır sesler (özel ses nesnesi API'de var; erişim/koşullar: ______) | ______ |
| **Gizlilik** (metin dışarı gidiyor mu?) | Metin Google Colab'a gider (siz çalıştırırsınız); yapıtlar zaten herkese açık metin | Metin OpenAI'ye gider (herkese açık metin) | |
| **Süreklilik / kapanma riski** | Kendi kopyanız; Colab bağımlılığı | `gpt-audio-1.5` kullanımdan kalkma listesinde yok (2026-12-05); eski `tts-1` ailesi 2027-01-06'da kapanıyor | ______ |
| **Uygulamaya etkisi** | API sağlayıcısı yazmaya gerek yok; ses elle MP3 yüklenir (mevcut akış). Her metin değişiminde Colab'a dönmek gerekir | "Ses üret" düğmesi çalışır; değişen metinde otomatik üretim mümkün (maliyet limiti ile) | Yeni bir `TtsProvider` dosyası + env değişkenleri gerekir (T15c) |
| **Operasyon yükü** | Yüksek (GPU, Colab, elle yükleme) | Düşük | Düşük |

## 4. Karar (sahip doldurur)

- **Seçilen sağlayıcı / yöntem:** ______
- **Türkçe ve İngilizce için ses:** ______
- **Neden (kulağınızın duyduğu ve maliyet):** ______
- **Ne zaman üretilecek** (yayında otomatik / "Ses üret" düğmesi / elle yükleme): ______
- **Maliyet sınırı** (ayda en fazla ____ $): ______
- **Tarih:** ______

Karar verilince: ADR-020'nin "Karar" bölümüne bir satır eklenir ve gerekirse yeni görev (ör. T15c: seçilen sağlayıcının
üretim ayarları, Google/Azure sağlayıcısı) açılır. Bu görev (T15b) karar vermez.
