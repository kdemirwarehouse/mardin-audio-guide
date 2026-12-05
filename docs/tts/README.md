# Türkçe ses karşılaştırma seti (T15b)

Amaç: Türkçe sesli anlatım için hangi sağlayıcının kullanılacağına **kulakla** karar verebilmek. Bu klasör ve ilgili kod
**karar vermez**; kararı siz verirsiniz ve `comparison.md` tablosunun altındaki "Karar" bölümüne yazarsınız
(sonra bir ADR olur, bkz. `docs/DECISIONS.md` ADR-020).

| Dosya / komut | Ne işe yarar |
|---|---|
| `docs/tts/voxcpm2-colab.ipynb` | VoxCPM2'yi Google Colab T4 GPU'sunda çalıştırır; aynı referans sesle TR ve EN MP3 üretir |
| `npm run tts:samples` | Aynı 3 yer tutucu paragrafı, **Türkçe ve İngilizce**, yapılandırılmış her sağlayıcıyla (mock, OpenAI) okutup `tts-samples/` altına yazar |
| `docs/tts/comparison.md` | Dinledikten sonra dolduracağınız değerlendirme tablosu |
| `src/lib/tts/openai.ts` | Uygulamadaki OpenAI sağlayıcısı (`TTS_PROVIDER=openai`) |

## Referans ses için uyarı

> **Referans olarak yalnızca kendi sesinizi veya sahibinin izin verdiği bir sesi kullanın.**
> Başkasının sesini izinsiz klonlamak hukuken sorunlu olabilir; ayrıca VoxCPM2'nin README'si taklit, dolandırıcılık ve
> dezenformasyon amaçlı kullanımı açıkça yasaklar. Defterde `IZIN_VAR = False` varsayılandır: onu siz `True` yapmadan
> referans yükleme hücresi çalışmaz. İzinli bir ses kaydını, izin yazısıyla birlikte saklayın. Referans kaydı bu repoya **koymayın**.

## 1) VoxCPM2 — Colab defteri

1. <https://colab.research.google.com> → **Dosya → Not defterini yükle** → `docs/tts/voxcpm2-colab.ipynb`.
2. **Çalışma zamanı → Çalışma zamanı türünü değiştir → T4 GPU.**
3. Hücreleri sırayla çalıştırın: GPU kontrolü → kurulum (`pip install voxcpm`) → model yükleme → referans ses → metinler → üretim.
4. **Metin:** admin panelinde yapı → *İncele* → *Sesli anlatım* → **Seslendirme metni** açılır bölümünden TR ve EN metni kopyalayıp
   deftere (`TR_METIN`, `EN_METIN`) yapıştırın. Varsayılan `TR_METIN` ve `EN_METIN`, `tts:samples` ile aynı yer tutucu paragraflardır (EN, TR'nin birebir çevirisi).
5. **Referans ses:** kendi sesiniz, sessiz bir ortamda, tek konuşmacı (süre için resmî bir öneri yok; bizim önerimiz ~10–30 sn). Defter onu mono 16 kHz WAV'a çevirir ve en fazla
   30 sn'sini alır. Aynı referans hem TR hem EN üretimde kullanılır.
6. İki MP3 iner (`voxcpm2-tr.mp3`, `voxcpm2-en.mp3`). Defter en fazla 96 kb/s mono kullanır ve dosyayı **~3,8 MB**'ın altında tutar
   (admin sınırı 4 MB); sığmayacaksa bit hızını düşürür, 32 kb/s yetmezse metni bölmenizi söyler.
7. **Yükleme:** admin → yapı → *İncele* → *Sesli anlatım* → ilgili dilde MP3'ü seçin, not alanına `VoxCPM2` yazın.

Önemli ayrıntılar (resmî kaynaklardan):

- Türkçe, VoxCPM2'nin 30 dilinden biridir. Çıktı 48 kHz'dir; defter örnekleme hızını sabit yazmaz, `model.tts_model.sample_rate` ile okur.
- `generate()` metindeki satır sonlarını boşluğa çevirir; bu yüzden defter paragrafları tek tek üretip 0,4 sn sessizlikle birleştirir.
- **Tekrarlanabilirlik:** `generate()` içine `seed=` verilmez. Colab'daki güncel `voxcpm` sürümü bunu reddeder
  (`VoxCPM._generate() got an unexpected keyword argument 'seed'`). Defter bunun yerine her üretimden önce `torch.manual_seed(SEED)` ve
  `np.random.seed(SEED)` çağırır (`SEED = 42`). Bu, aynı GPU ve sürümde benzer sonuç vermeyi hedefler; bit düzeyinde aynı çıktı garanti edilmez.
- Model kartı "çok uzun veya çok ifadeli girdide ara sıra kararsızlık" olabileceğini söyler; defter 800 karakterden uzun paragraf için uyarır.
- `optimize=False` ve `load_denoiser=False` kullanılır: `optimize=True` ilk yüklemede `torch.compile` ısınması yapar (T4'te yavaş, ek hata noktası); gürültü giderici gerekmez.
- Lisans: kod ve model ağırlıkları **Apache-2.0** (ticari kullanım serbest); kötüye kullanım yasağı yukarıdaki uyarıdadır.

### Doğrulanamayanlar (dürüst not)

- **Defteri Colab'da çalıştırmadım.** Bu ortamda GPU, ffmpeg ve Colab yok. `seed=` hatasını sizin Colab çalıştırmanız ortaya çıkardı; düzeltmeyi de ben denemedim. Defterin sözdizimi ve yapısı (JSON, hücreler, güvenlik
  kutusu, 4 MB payı) `npm run test` ile denetleniyor; üretim ve MP3 dışa aktarma kısmının gerçek çalışması **ilk denemede sizin
  tarafınızda** doğrulanacak. Bir hata görürseniz hata metnini bana iletin.
- **T4 ve bfloat16:** modelin ağırlıkları `bfloat16` olarak ayarlı (`config.json`) ve kod CUDA'da dtype'ı değiştirmez. T4 (Turing)
  bf16'yı yerel desteklemeyebilir; bu kaynaklardan T4'ün sorunsuz çalışacağı **kanıtlanamadı**. Hugging Face'teki resmî defter
  `gpuType: T4` ile ayarlı ve ~8 GB VRAM yazıyor (T4'te 16 GB var), ama bu bir garanti değildir. Defterin 1. hücresi
  `torch.cuda.is_bf16_supported(including_emulation=False)` sonucunu gösterir. Model yüklenmez, çok yavaş kalır veya bozuk ses
  çıkarsa yedek yollar: Colab'da bf16 destekleyen GPU (ücretli L4/A100), ya da kendi bilgisayarınızda CUDA ≥ 12 + PyTorch ≥ 2.5 (ADR-020 §9).
- Resmî README'de Colab bağlantısı yok; HF model sayfasında bir defter var ve yalnızca model yükleyip bir cümle üretir
  (`sf.write(..., 16000)`; bu, 48 kHz çıktıyla çelişiyor, biz modelden okuruz).

## 2) OpenAI — `gpt-audio-1.5`

- Anahtar: `TTS_API_KEY` (`TRANSLATION_API_KEY`'e **geri düşülmez**, ADR-020 §4). `TTS_PROVIDER=openai`. İsteğe bağlı `TTS_MODEL`
  (varsayılan `gpt-audio-1.5`) ve `TTS_VOICE` (varsayılan `marin`; OpenAI dokümanındaki sesler: alloy, ash, ballad, coral, echo,
  sage, shimmer, marin, cedar, verse).
- `tts-1`, `tts-1-hd`, `gpt-4o-mini-tts` kullanılmaz: OpenAI'nin TTS rehberine göre **6 Ocak 2027**'de kapanacak; kod bu modelleri reddeder.
- Model, `/v1/chat/completions` üzerinden MP3 döndürür (WebSocket/PCM gerekmez). Sohbet modeli olduğu için metne "cevap" verebilir;
  bu yüzden sistem talimatı "aynen oku" der ve dönen **döküm (transcript)** kaynak metinle karşılaştırılır; uyuşmazsa ses saklanmaz.
- Fiyat (OpenAI model sayfası, Aralık 2026): metin girişi 2,5 $/1M token, **ses çıkışı 64 $/1M token**. Gerçek maliyeti `tts:samples`
  sonrası OpenAI panelindeki kullanımdan okuyun.
- Anahtar yoksa admin ekranı "Ses sağlayıcısı yapılandırılmamış" der ve hiçbir şey üretilmez.

## 3) Kulak testi: `npm run tts:samples`

```bash
npm run tts:samples
```

- `.env.local` okunur. **Mock** her zaman çalışır (sessiz MP3, yalnızca borunun çalıştığını gösterir). **OpenAI** yalnızca
  `TTS_API_KEY` tanımlıysa çalışır, yoksa "Atlandı: yapılandırılmamış" yazar.
- Her sağlayıcı için **önce 3 Türkçe, sonra 3 İngilizce** paragraf okunur (`locale` doğru geçirilir): TR ≈ 930, EN ≈ 1 050 karakter,
  toplam ≈ 1 980 karakter. Önceki sürüme göre OpenAI maliyeti yaklaşık iki katıdır (yine küçük).
- Çıktı: `tts-samples/<zaman>/<sağlayıcı>/tr-paragraf-N.mp3` ve `en-paragraf-N.mp3`; ayrıca `manifest.json`. Klasör `.gitignore`'dadır.
- `manifest.json`: her sonuçta `locale` (`tr` / `en`), `paragraph`, `file`, bayt, üretim süresi (ms), ses ve hata alanı bulunur;
  `paragraphs[].characters` her dil için ayrı karakter sayısını (`{ "tr": …, "en": … }`) verir.
- İngilizce metinler Türkçelerin çevirisidir: aynı `id`, aynı içerik, aynı sayılar, soru, ünlem, `TODO` ve `Lorem ipsum`; yeni bilgi yoktur
  (AGENTS.md §8). Metinler `src/lib/tts/samples/paragraphs.ts` içinde tek yerdedir; defter ve testler oradan okur.
- VoxCPM2'nin çıktısı bu komuttan değil defterden gelir; aynı paragraflar defterin varsayılan `TR_METIN` ve `EN_METIN`'idir.
- Kör dinleme için dosyaları dil başına `A-…`, `B-…`, `C-…` diye yeniden adlandırıp kimin hangisi olduğunu bir kenara yazın (bkz. `comparison.md`).

## Kaynaklar (doğrulanma tarihi: 2026-12-05)

VoxCPM2
- Resmî repo README: <https://raw.githubusercontent.com/OpenBMB/VoxCPM/HEAD/README.md> (kurulum, Python/PyTorch/CUDA gereksinimleri, API, 30 dil, ~8 GB VRAM, Apache-2.0)
- Model kartı: <https://huggingface.co/openbmb/VoxCPM2> ve resmî defter: <https://huggingface.co/openbmb/VoxCPM2.ipynb>
- `config.json` (`dtype: bfloat16`, 16 kHz giriş / 48 kHz çıkış): <https://huggingface.co/openbmb/VoxCPM2/raw/main/config.json>
- `from_pretrained` / `generate` imzaları: <https://github.com/OpenBMB/VoxCPM/blob/main/src/voxcpm/core.py>
- Lisans: <https://github.com/OpenBMB/VoxCPM/blob/main/LICENSE>
- PyTorch bf16 denetimi: <https://docs.pytorch.org/docs/stable/generated/torch.cuda.is_bf16_supported.html>

OpenAI
- TTS rehberi (kullanımdan kalkma ve kapanış tarihi): <https://developers.openai.com/api/docs/guides/text-to-speech>
- Chat Completions ile ses: <https://developers.openai.com/api/docs/guides/audio-chat-completions>
- Model sayfası (fiyat): <https://developers.openai.com/api/docs/models/gpt-audio-1.5>
- Kullanımdan kalkanlar: <https://developers.openai.com/api/docs/deprecations>
