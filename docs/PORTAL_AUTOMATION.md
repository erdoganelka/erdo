# Teknoloji portalı otomasyon planı

## Faz 1

Portal, Node ile önceden oluşturulan HTML ve bağımlılıksız CSS/JavaScript ile mevcut Cloudflare Workers Static Assets dağıtımını kullanır. `portal/stories.json` örnek içerik kaynağıdır ve yayın paketinin dışında kalır. `tools/render-portal.mjs` bu kayıtları HTML'e dönüştürür. Arama ve kategori filtreleri tarayıcıda çalışır. Portal metinleri TR ve EN alanlarına ayrılmıştır. Dil seçimi tarayıcıda saklanır. Ayrı dil URL'leri ve hreflang, iki dilde kalıcı makale adresleri hazır olduğunda eklenir.

`node tools/site.mjs` yerel sunucuyu, `node tools/site.mjs --build` Cloudflare paketini hazırlar. Windows PowerShell'de farklı bir port için önce `$env:PORTAL_PREVIEW_PORT='5102'` ayarlanabilir.

Mevcut /about.html, /about.html#contact, /blog/, /blog/index.html, makalelerin .html ve uzantısız adresleri ile /index.html korunur. /contact.html doğrulanmış mevcut bağlantıları kullanır. /loopwords/ bağımsız uygulamaya ayrılmıştır.

## Faz 2 · Topla ve doğrula

1. İzin verilen RSS ve resmi API kaynaklarını ekle. Başlangıçta üretici güvenlik duyuruları, resmi ürün blogları ve seçili GitHub sürümleri kullan. Kaynak URL ve yayın tarihini sakla. CVE Radar için CVE kimliğini, AI Radar için resmi model/sürüm duyurularını ve GitHub Radar için depo kimliği ile release etiketini kullan.
2. Ortak JSON şemasına `id`, `category`, `sourceUrl`, `sourceName`, `publishedAt`, `status`, `title.tr/en`, `summary.tr/en`, önem ve doğrulama alanları ekle. URL ve kaynak kimliğiyle tam tekrarları, başlık ve tarih yakınlığıyla olası tekrarları tespit et. Önemi kaynak türü, güncellik ve etkiden türet. CVE için yalnızca kaynakta yayımlanan önem derecesini kullan.
3. Özetleri Groq Free Tier ile yalnız Actions ortamında oluştur. Anahtar GitHub Actions secret olarak saklanır. Özeti kaynak metniyle sınırla ve yeni iddia eklenmesine izin verme. Kotaları hesap panelinden doğrula. Kota dolarsa mevcut arşivi koru ve yeni öğeleri beklet. [Groq kota belgeleri](https://console.groq.com/docs/rate-limits)
4. İlk sürümü manuel çalıştır ve içerik farkını inceleme için PR'a aktar. Kaynaksız kayıtları, yanlış tarihleri ve tekrarları doğrula. Yayına yalnızca onaylı kayıtlar girsin. DEMO kayıtları ayrı kalsın.

## Faz 3 · Planla ve yayımla

1. Kullanıcı onayından sonra GitHub Actions üzerinde günde bir `schedule` çalıştır. Aynı anda tek işlem, süre ve öğe sınırı kullan. Güncel kayıtları tarihli JSON arşivine yaz. Değişiklik yoksa PR üretme. GitHub zamanlaması varsayılan dalda çalışır. [GitHub Actions zamanlama](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
2. Onaylı PR master'a alındığında mevcut Cloudflare Workers Builds üzerinden statik paketi yayımla. Önce PR Preview'da URL, kaynak bağlantısı ve içerik farkını kontrol et. Son çalışan sürüm Cloudflare Deployments üzerinden geri yüklenebilir.
3. CVE, AI ve GitHub Radar görünümlerini ortak arşivden üret. Günlük teknoloji özetini o günün onaylanmış öğelerinden ve kaynak bağlantılarından oluştur.

## Faz 2 · Yerel çalışma

- `node tools/collect-news.mjs` dokuz resmî kaynağı anahtarsız sorgular. Her kaynak için en fazla üç yeni kayıt, 9 saniye timeout ve bir yeniden deneme. Çalıştırma başına en fazla 18 istek. Uzun Retry-After durumunda kaynak sonraki çalıştırmaya kalır. Kaynaklar bağımsız çalışır. Mevcut arşiv korunur ve en yeni 90 tekil kayıt saklanır.
- Ham arşiv `.wrangler/portal-news.json` altında tutulur. Yeni kayıtlar `pending-review` durumundadır. Normalleştirilmiş kaynak URL kimliği, CVE kimliği ve aynı güne ait normalleştirilmiş başlıklar tekrarları ayıklar. NVD yalnızca varsa kaynağın birincil CVSS metriğini gösterir. CISA KEV tarihi kataloğa eklenme tarihidir.
- `node tools/draft-news.mjs --confirm-free-tier <yerel-kanıt.json>` yalnız Groq Console'da Free planı ve model kotası doğrulanmış kuruluşun `GROQ_API_KEY` ortam değişkeniyle çalıştırılır. Haber kimliği başına 40–1.000 karakter kaynak notu gerekir. En fazla üç öğe tek standart sohbet isteğinde işlenir. 15 saniye timeout, 1.500 çıktı token üst sınırı ve sıfır tekrar kullanılır. Yanıt kimlik, uzunluk, sayı ve bitiş durumu üzerinden doğrulanır. Taslaklar `.wrangler/portal-summary-drafts.json` içinde `pending-review` olarak kalır. Sağlayıcının ücretli Batch hizmeti kullanılmaz.

Zamanlanmış workflow ve otomatik haber yayını kapalıdır. Groq bu aşamada çağrılmadı. Ek aylık maliyet hedefi $0.

## Faz 2 · Ana sayfa ve Teknoloji Radarı

Manşetler onaylı yayın setinden oluşturulur. Oklar, dokunmatik kaydırma ve klavye ile gezinilir. 8 saniyelik otomatik geçiş odakta, fare üzerindeyken ve elle gezinirken durur. Azaltılmış hareket tercihi otomatik geçişi kapatır. Akış tarihe veya resmi CVSS, CISA KEV ve editoryal önceliğe göre sıralanır. Son Dakika yalnızca bir saat içinde kontrol edilmiş ve son 24 saatte güncellenmiş, açık, sağlayıcının yüksek etkili olarak işaretlediği olayları gösterir. Bir saatlik eşik gösterim tazeliği içindir. Kontrol periyodu belirlemez.

| Radar | Bu faz | Sonraki entegrasyon |
| --- | --- | --- |
| System Status Radar | Cloudflare, GitHub ve Google Cloud için manuel anlık veri, başlangıç, güncelleme, etkilenen servis, durum ve varsa çözülme zamanı | Azure ve AWS kapsamı, kaynak yaşı ve hataları için izleme |
| CVE Radar | NIST NVD ve CISA KEV kayıtları | Yama/advisory eşleme, CVE ayrıntı filtresi |
| AI Radar | OpenAI resmi akışı | Model ve araç türlerine göre deduplication, ek resmi sağlayıcılar |
| GitHub Radar | Node.js Releases ve GitHub Status | Proje seçimi, sürüm ve platform olaylarının ayrı görünümü |
| Cloud Radar | AWS, Google Cloud ve Cloudflare haberleri, kaynak doğrulaması yapılan olaylar | Servis ve bölge filtreleri |

Günlük haber toplama için `node tools/collect-news.mjs` korunur. Ayrı manuel durum komutu `node tools/collect-status.mjs`, `.wrangler/portal-status.json` dosyasına sağlayıcı sonuçlarını ve kontrol zamanını yazar. Uç başına en fazla iki istek, 9 saniye timeout, çalıştırma başına en fazla altı istek. Saatlik veya daha sık periyot henüz belirlenmedi. Kaynak bazlı kota, cache/koşullu istek desteği ve hata davranışı doğrulandıktan sonra günlük haber işinden bağımsız bir kontrol tasarlanacak.

- [Cloudflare Status API](https://www.cloudflarestatus.com/api), [GitHub Status API](https://www.githubstatus.com/api) ve [Google Cloud JSON geçmişi](https://status.cloud.google.com/incidents.json) anahtarsız olarak bu önizlemede denendi.
- [Azure Status](https://learn.microsoft.com/en-us/azure/service-health/azure-status-overview) genel kapsamlı olaylar için RSS yayımlar. [AWS Health Dashboard](https://health.aws.amazon.com/health/status) servis bazlı RSS sağlar. İlk entegrasyonda uygun servis ve bölge kapsamı seçilecek.
- [Herkese açık Microsoft hizmet durumu](https://status.cloud.microsoft/Office) geniş kapsamlı olayları gösterir. Teams ve Microsoft 365 için ayrıntılı [Graph Service Health](https://learn.microsoft.com/en-us/graph/service-communications-concept-overview) tenant yetkisi gerektirir. Özel tenant verisi halka açık akışa alınmaz.

## Faz 02.1 · Üretim build'i ve yayın kapısı

- `content/approved-news.json` sürümlü yayın girdisidir. Kaynağı karşılaştırılmış beş iki dilli haber ve sahibi tarafından sağlanan LoopWords duyurusu içerir. İngilizce başlıklar özgün kayıtlardır. Türkçe başlıklar ve iki özet editoryal metinlerdir. İncelemesi bekleyen 22 ham haber üretim girdisine alınmadı.
- Onaylı seti güncellemek için doğrulanmış kaydı editoryal incelemeden sonra elle taşı. Toplayıcı ve Groq taslak aracı yayın girdisine yazmaz. Build boş seti, eksik çeviriyi, onaysız kayıtları ve mükerrer kimlik, URL veya CVE'yi reddeder. Üretim paketi `.wrangler`, API çağrısı, DEMO kaydı veya secret gerektirmez.
- `content/status-snapshot.json` son doğrulanmış manuel durum kaydını içerir. Yaşı bir saati aşan olay görünümü tarihsel olarak işaretlenir. Başarısız kaynak kontrolü bilinmeyen durum olarak görünür. Tarayıcı süre dolduğunda Son Dakika şeridini gizler. `node tools/site.mjs --live-status` yalnız yerel önizleme için daha yeni bir manuel arşiv kullanabilir.
- Yerel build için `node tools/site.mjs --build`. Ayrı yayın onayı sonrası PR Preview'da altı kayıt ve iki dil, eski URL'ler ve Son Dakika tazeliği kontrol edilir. Master'a onaylı merge sonrasında Workers Builds mevcut komutlarla üretime çıkar. Canlı HTTP/HTTPS ve LoopWords adresi doğrulanır. Sorunda önceki Worker dağıtımına dönülür.
- Faz 03 öncesi PR temelli onay, Actions Secrets üzerinden Free anahtar, tekil çalışma, kota ve kaynak sağlığı takibi, başarısız toplamada son iyi yayın seti, preview ve rollback doğrulaması gerekir. Otomatik yayın ve schedule bu çalışmada etkinleştirilmedi.

### Faz 02.2 · Yayın kanıtı

Workers Builds üretim çıktısının ana sayfasına geçerli biçimdeki `WORKERS_CI_COMMIT_SHA` ve `WORKERS_CI_BUILD_UUID` değerleri eklenir. Yayın kontrolünde canlı HTML'deki `portal-build-commit` değeri GitHub master ve `portal-build-id` değeri GitHub Cloudflare check kaydıyla eşleştirilir. Önceki yayın için Git geri dönüş referansı `4ea8bf9`, Cloudflare build referansı `96965125-e5fc-4d59-8c0f-ea9e6417073d`. Hızlı rollback için ilgili önceki Worker version UUID'si Cloudflare Deployments ekranından seçilir. Gerekirse GitHub'da merge revert PR'ı açılır. LoopWords Worker ve yönlendirme kuralları rollback kapsamının dışındadır.

[PR #1](https://github.com/erdoganelka/erdo/pull/1) için özellik SHA'sı `f1b9c50ae1d27fa76e0724bfebf16139a5818759`, başarılı PR build kimliği `2972eb8b-1d30-429d-bd4d-dd634a77adb0`. Doğrudan Preview URL'si alınamadı ve yerel yayın paketiyle doğrulandı. Üretimde `2bb822566b7ab676f0f258e152549588094d43d9` ve `9257e561-2de9-4b27-a37f-6f2d346a7de8`, canlı HTML ve GitHub check kaydında eşleşti. Masaüstü, mobil, haber detayları, dil, tema, eski URL'ler ve LoopWords doğrulandı. Build kimliği Worker version UUID'sinden ayrıdır. UUID'ler Cloudflare Deployments ekranında teyit edilir. Faz 03 için Groq, zamanlanmış toplama ve otomatik yayın kapalıdır.

### Faz 02.3 · Editoryal sayfalar ve medya

- Onaylı haberlerde kalıcı `slug`, eşleşen `body.tr/en` paragraf dizileri ve varsa `updatedAt`, `incident` ve `media` alanları kullanılır. Olay yapısı başlangıç, güncelleme, sağlayıcı durumu, kaynak, etkilenen servisler ve kanıtlıysa iki dilli kapsamı içerir. Henüz incelemesi yapılmamış olaylar haber makalesi yerine Radar anlık kayıtlarında görünür. Groq taslakları aynı editoryal inceleme kapısından geçmeye devam eder.
- Medya kayıtları `mediaType`, yerel `imageUrl`, `thumbnail`, `altText.tr/en`, `credit`, `sourceUrl`, `license`, `licenseVerificationStatus` ve gerektiğinde `videoEmbedUrl` taşır. Yalnız birinci taraf veya doğrulanmış kayıtlar görüntülenir. Kapak, küçük görsel, ürün görseli, ekran görüntüsü ve galeri yerel varlık kullanır. Faz 02.3 kapakları mevcut özgün temsili görseller ve kategori SVG'leridir. LoopWords görseli herkese açık giriş ekranının birinci taraf proje görüntüsüdür.
- Video oynatıcı, onaylı YouTube gizlilik geliştirmeli veya Vimeo bağlantısına kullanıcı tıkladığında yüklenir. Onaylı video kaydı bulunmadığından boş video bölümü gösterilmez.
- Mevcut `node tools/site.mjs --build` komutu yeni haber, Projeler ve Radar sayfalarını statik üretir. Eski blog ve makale adresleri korunur. `/brand-preview/` ve iki alternatif logo yalnız yerel sunucuda bulunur. Yayın paketi kaynak arşivleri veya DEMO haberleri içermez. Faz 03 toplama, inceleme ve yayın planı değişmedi.

### Faz 02.4 · Teknoloji TV ve sağlayıcılar

`content/videos.json` yayıncı, resmî kanal, orijinal video adresi, gömme adresi, yayın tarihi, kategori, iki dilli başlık ve ayrı küçük görsel haklarını taşır. Süre, doğrulanırsa `durationSeconds` alanı ile gösterilir. `tools/media.mjs` kayıtları, kanal ve video kimliği eşleşmesini, doğrulanmış medya haklarını ve güvenli gömme adreslerini kontrol eder. Portal yalnızca yerel SVG küçük görseller yükler. Video, bir kullanıcı tıklamasından sonra YouTube gizlilik geliştirmeli oynatıcıdan alınır. Kaynak bağlantısı erişilebilir kalır. Video indirilmez ve yeniden barındırılmaz. [YouTube gömme kuralları](https://support.google.com/youtube/answer/171780)

| Sağlayıcı | Seçim ve doğrulanmış koşul |
| --- | --- |
| Manuel resmî YouTube kayıtları ve kanal Atom akışı | İlk katalog manuel. Faz 03 için izinli `channel_id` listesinden anahtarsız [YouTube kanal akışı](https://developers.google.com/youtube/data/guides/push_notifications) seçildi. Akışa Data API kotası atfedilmez. Başlık ve tarih aday olarak alınır, kanal ve gömme izni editoryal olarak doğrulanır. |
| YouTube Data API v3 | Süre ve gömme durumu gibi eksik metadata gerekirse kullanılacak. API anahtarı gerekir. Belgelenen varsayılan günlük kota 100 `search.list`, 100 `videos.insert` ve diğer uçlar için toplam 10.000 birim. Bu projede yalnız bilinen kimliklere `videos.list` düşünülüyor. [Kota](https://developers.google.com/youtube/data/determine_quota_cost) |
| Pexels | Faz 03 için isteğe bağlı tematik görsel kaynağı. Ücretsiz API anahtarı başına varsayılan 200 istek/saat ve 20.000 istek/ay. API kullanımında Pexels bağlantısı görünür tutulur ve fotoğrafçı kredisi saklanır. [API koşulları](https://www.pexels.com/api/documentation/) · [Lisans](https://www.pexels.com/license/) |
| Pixabay | Entegre edilmedi. Anahtar gerekir. Varsayılan 100 istek/60 saniye, yanıtlar 24 saat önbelleğe alınır ve kalıcı hotlink kullanılmaz. [API ve koşullar](https://pixabay.com/api/docs/) |
| Openverse | Entegre edilmedi. Anonim ve OAuth uygulama profilleri farklı kısıtlanır. Kesin kota, uygulanacak profil ve yanıt başlıklarından teyit edilir. Katalogdaki lisans etiketi orijinal varlık sayfasında tekrar kontrol edilir. [API profilleri](https://docs.openverse.org/api/reference/authentication_and_throttling.html) |
| Wikimedia Commons | Entegre edilmedi. Kamuya açık dosya kayıtları okunabilir. Sabit kota varsayılmaz. API istemcisi tanımlı User-Agent, seri ve önbellekli istek, geri çekilme ve dosyaya özgü lisans/atıf kurallarını izler. [API ilkeleri](https://www.mediawiki.org/wiki/API:Etiquette) · [Yeniden kullanım](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) |

**Faz 03 için anahtar kurulumu.** Kanal akışı ve manuel katalog anahtar gerektirmez. İsteğe bağlı YouTube metadata işi için Google Cloud Console → **APIs & Services → Library → YouTube Data API v3 → Enable**, ardından **Credentials → Create credentials → API key**. Anahtarı yalnız YouTube Data API v3 ile sınırlandır, **Quotas** sayfasında proje kotasını doğrula ve sunucu ortamında veya GitHub Actions secret olarak `YOUTUBE_DATA_API_KEY` kullan. [Google kurulum kılavuzu](https://developers.google.com/youtube/data/guides/authentication) Pexels için hesabın [API key sayfasından](https://www.pexels.com/api/new/) ücretsiz anahtar iste, sağlayıcının belirttiği Authorization başlığına yalnızca sunucu tarafındaki `PEXELS_API_KEY` değerini ver. Bir adım billing veya kart isterse sağlayıcı çağrısı yapılmaz. Bu fazda anahtar üretilmedi, kimlik doğrulamalı API çağrısı yapılmadı.

İlk tercih özgün editoryal görseller, izin koşulu kaydedilmiş resmî basın varlıkları ve yerel SVG fallback. Ürünü veya olayı fotoğraf gibi temsil etmeyen illüstrasyonlar açıkça temsili olarak etiketlenir. LoopWords'un oturum içi ekranı bağımsız doğrulanamadığından proje ve duyuru için özgün illüstrasyon kullanılır. Gelecekte aday veri, lisans doğrulaması ve editoryal onay adımlarından geçer. Faz 03 zamanlaması henüz etkin değil. Logo B (Devre) etkin seçimdir ve geliştirme amaçlı logo önizlemesi pakette yer almaz.

### Faz 02.5 · Onaylı editoryal sürüm

Faz 02.3 ve 02.4 görsel kapsamı ve Devre logosu sahibi tarafından onaylandı ve kapatıldı. Önceki üretim için geri dönüş referansı `2bb822566b7ab676f0f258e152549588094d43d9` ve Workers Builds `9257e561-2de9-4b27-a37f-6f2d346a7de8`. Headless Chrome kanıtı oynatıcı yüklemesini kapsar. Video akışının ilerlemesi doğrulanmadı. Faz 03'e geçilmedi.
