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

### Faz 03 · Manuel deneme ve kabul akışı

`node tools/automate.mjs all --fixture` barındırılan runner ile aynı giriş noktasını kullanır. `news-videos`, `news`, `security`, `system`, `github` ve `videos` kapsamları ayrı çalışabilir. `--reuse-collection` ağ ve AI adımlarını atlar. `--fixture` yalnız editoryal dönüşümü simüle eder. `node tools/site.mjs --automation-preview` açıkça işaretli taslakları yalnızca `/_automation/news/` altında gösterir. Üretim build'i sadece doğrulanmış, onaylı veri setini okur.

Toplayıcılar `.wrangler/automation/` altındaki son iyi veriyi kullanır. Kaynak başarısız olursa başarılı kaynaklar birleştirilir. Tam haber hatasında var olan dosya aynen kalır. Kimlik kaynağa bağlıdır. Canonical URL, CVE ve aynı gün başlığıyla tekrarlar ayıklanır. Groq işi kaynak bilgileri değişince yeniden aday olur. Kararlı iç slug kaynak kimliğinden üretilir. Başlık, gün, CVSS ve kaynak ayrı kanıt alanlarında tutulur. Yeni metinler ayrı taslak alanında kalır. Uygun kaynak özetinden en çok 450 karakter iç not alınır. Makale gövdesi toplanmaz. Üretim girdileri işlem öncesi ve sonrası karşılaştırılır.

Medya katmanı makaleye bağlı onaylı resmî/yeniden kullanılabilir medya ve açık lisans kayıtlarını seçer. Pexels isteğe bağlıdır ve her işte en çok üç tematik inceleme adayı üretir. İzin ve alt metin doğrulanmadan görüntülenmez, indirilmez veya önbelleğe alınmaz. Geçerli yerel illüstrasyon veya kategori SVG'si kullanılır. YouTube Atom adaylarında kanal kimliği ve tarih karşılaştırılır. Yeni video kimlikleri tekilleştirilir ve çalıştırma başına en çok iki aday için oEmbed ile yayıncı ve gömme izni kontrol edilir. Doğrulanmış YouTube Data API ile yalnız seçili kimliklerin süresi alınabilir. Mevcut onaylı video kataloğu korunur.

Radar, NVD/CISA KEV ve [GitHub Security Advisories](https://docs.github.com/en/rest/security-advisories/global-advisories), OpenAI ve bulut yayınları ile Node.js, TypeScript ve Workers SDK depo/sürüm verisini kullanır. Resmî Cloudflare/GitHub operasyon sinyali ile olay verisi birlikte değerlendirilir. Çözülmüş olaylar kaynak durumlarını taşır. Tarihsel veya eksik sinyal operasyonel iddiası üretmez. AWS ve Azure kamuya açık bildirimleri not olarak tutulur. Teams/Microsoft 365 için yalnız halka açık sayfaya erişim kontrolü yapılır. Tenant erişimi ve küresel durum iddiası yoktur. Apple ve NVIDIA video akışları çalıştı. Apple Newsroom/MSRC RSS biçimi doğrulanamadı. NVIDIA haber RSS'i [kullanım koşulları](https://www.nvidia.com/en-us/about-nvidia/rss/) nedeniyle otomatik yayın listesine alınmadı.

GitHub workflow, **workflow_dispatch**, tek eşzamanlı iş, 5 dakika zaman aşımı, `contents: read`, sınırlı artifact saklama ve cache geri yükleme kullanır. Ücret riskini sınırlamak için standart runner yalnız public depo bağlamında çalıştırılır. Eşik veya hata durumunda per-source durumlar rapora yazılır. Editör, taslak ile kaynak notunu kıyaslayıp düzenler, kimlik ve tarih ile onayı kaydeder. Kabul denetimi fixture, kopya, eksik iki dilli içerik ve değişmiş kaynak olgularını reddeder. Sadece değişen geçerli set için digest içeren yerel öneri oluşur. Boş/aynı öneride PR açılmaz. Bu fazda bot PR, üretim güncellemesi, merge ve deploy yoktur.

### Faz 03 · Anahtarlar ve ücretsiz koşullar

GitHub **Settings → Secrets and variables → Actions → New repository secret** alanında aşağıdaki adları kullan. Yerel kullanımda aynı adla ortam değişkenini, değer terminal geçmişine veya çıktıya girmeyecek yöntemle ayarla. Hiçbir anahtarı repoya yazma.

| Sağlayıcı | Kurulum ve minimal doğrulama |
| --- | --- |
| Groq · `GROQ_API_KEY` | [Groq Console](https://console.groq.com/keys) hesabı ve Free kuruluş gerekir. **Settings → Billing** altında Free planı, **Limits** altında model kotasını doğrula, Free projede anahtarı oluştur. Ücretli plan için ödeme yöntemi gerekir, Free için bu geçiş yapılmaz. `openai/gpt-oss-20b` Free varsayılanı 30 RPM, 1.000 RPD, 8.000 TPM ve 200.000 TPD. İlk doğrulama, gerçek kaynak notlu adaylar varken `node tools/automate.mjs news --confirm-groq-free`. En fazla bir istek, üç öğe, 2.500 çıktı tokenı, tekrar yok. [Kotalar](https://console.groq.com/docs/rate-limits) · [Billing](https://console.groq.com/docs/billing-faqs) |
| Pexels · `PEXELS_API_KEY` | [Pexels hesabı ve API kaydı](https://www.pexels.com/api/new/) gerekir. Ücretsiz plan şartlarında başlığı sunucu tarafında gönder. Bekleyen adaylar varken `node tools/automate.mjs news --confirm-groq-free --confirm-pexels-free` üç isteğe kadar kullanır. Groq etkinliği istenmiyorsa yerel fixture ile Pexels'i bağımsız doğrulamak için `node tools/automate.mjs news --fixture --confirm-pexels-free` çalıştır. Bu durumda önceki fixture cache'i tüm adayları işlemişse yeni aday gerekir. Kota 200/saat, 20.000/ay. [API ve atıf](https://www.pexels.com/api/documentation/) |
| YouTube · `YOUTUBE_DATA_API_KEY` | Anahtarsız Atom akışı varsayılan. [Google Cloud Console](https://console.cloud.google.com/) hesabı ve projesinde **APIs & Services → Library → YouTube Data API v3 → Enable**, sonra **Credentials → Create credentials → API key**. Anahtarı yalnız bu API ile sınırla. Kota panelini doğrula ve billing veya kart aktivasyonu isteyen adımı ilerletme. `node tools/automate.mjs videos --confirm-youtube-free` bir `videos.list` isteğine kadar kullanır. Bu uç için ayrı arama yapılmaz ve belgelenen ortak varsayılan 10.000 birim/gün. [Kurulum](https://developers.google.com/youtube/data/guides/authentication) · [Kota](https://developers.google.com/youtube/data/determine_quota_cost) |
| GitHub | Public API yerelde anahtarsız. Actions üzerinde dahili salt okunur `GITHUB_TOKEN`; yeni secret gerekmez. [REST limitleri](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api) |

### Faz 03 · Tahminler ve etkinleştirme kapısı

30 günlük ay varsayımı. Gerçek yerel ölçümde anahtarlı istek veya Cloudflare build/deploy yok. Aşağıdakiler gelecekteki üst kullanım tahminleridir.

| İş | Başlangıç tahmini |
| --- | --- |
| Haber/görsel/video 6 saatte bir, güvenlik/GitHub 6 saatte bir, sistem durumu 2 saatte bir | 4 + 4 + 12 = 20 iş/gün, 30 günde 600 iş. Güvenlik ve GitHub toplaması tek runner işinde birleşecek. İş başına faturalanan 1/2/3/4 dakika ile 600/1.200/1.800/2.400 dakika/ay. 5 dakikalık zaman aşımı üst sınırı 3.000 dakika/ay. Standart public runner ücretsiz. Private GitHub Free 2.000 dakika ve 500 MB artifact kotası için iş başına ortalama faturalanan 3 dakika 20 saniyenin altında ve diğer işler için pay gerekir. İş süreleri ölçülene kadar zamanlama kapalı. Gerekirse birleştir veya sıklığı düşür. [Actions kotaları](https://docs.github.com/en/billing/concepts/product-billing/github-actions) |
| Groq ve Pexels | Haber ve güvenlik işleri için en çok 8 Groq isteği/gün (240/ay), 24 Pexels isteği/gün (720/ay). Groq istek başına 2.500 çıktı tokenıyla en çok 20.000 çıktı tokenı/gün ve ayrıca girdiler. İlk manuel koştuda token ve dakika ölçülecek. |
| YouTube | Dört Atom koşusu/gün. Küçük bir izinli kanal listesi ve en fazla iki oEmbed kontrolü/koşu. İsteğe bağlı Data API en fazla 4 birim/gün, 120 birim/ay. |
| GitHub API | Metadata, en son sürüm ve güvenlik sorgularında yaklaşık 24 çağrı/gün, 720/ay; bir tekrar üst sınırı yaklaşık 48/gün. Anahtarsız 60/saat/IP, Actions token 1.000/saat/depo. |
| Cloudflare | Yerel ve manuel dry run sıfır dağıtım. İleride günde en fazla bir onaylı build ve tahmini 1–3 dakika ile 30–90 build dakikası/ay. Workers Builds Free 3.000 dakika/ay. [Cloudflare limiti](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) |

İlk yetkili GitHub çalıştırmada manuel workflow'u kullan, çıktı ve gerçekleşen kullanım süresini ölç, onaylı yayın kümesinin korunduğunu kontrol et. Ardından kaynak ve lisans incelemesi, ilk Free Groq denemesi, PR/fingerprint ve rollback doğrulaması yapılır. Zamanlama varsayılan dalda best-effort'tur. Ücretsiz kullanım, ifade edilen tahmin ve sağlayıcı limitleri doğrulanmadan etkinleştirilmez.

### Faz 02.5 · Onaylı editoryal sürüm

Faz 02.3 ve 02.4 görsel kapsamı ve Devre logosu sahibi tarafından onaylandı ve kapatıldı. Önceki üretim için geri dönüş referansı `2bb822566b7ab676f0f258e152549588094d43d9` ve Workers Builds `9257e561-2de9-4b27-a37f-6f2d346a7de8`. Headless Chrome kanıtı oynatıcı yüklemesini kapsar. Video akışının ilerlemesi doğrulanmadı. Faz 03'e geçilmedi.

[PR #2](https://github.com/erdoganelka/erdo/pull/2) birleştirildi. Özellik SHA'sı `7d5dd2393026fe9529e2676c38d0488c630da813`, master merge SHA'sı `5b43c8a8ffd680b65415e7f7e519fc3d55aebfa6`. Cloudflare üretim build'i `b17d3e47-4e44-4582-b40e-1720c3df87aa` başarılı. Canlı HTML, GitHub master SHA'sı ve Cloudflare check kimliğiyle eşleşti. Canlı Devre/favicon, iç haberler, Teknoloji TV, Projeler, Radar, dil/tema, mobil ve LoopWords doğrulaması geçti. Sadece oynatıcı yüklemesi doğrulandı. Yayın için yeni bir anahtar gerekmedi.

Faz 03'te elle derlenen katalog ve resmî YouTube kanal akışı anahtarsızdır. Özet taslağı için Free plan ve kotası doğrulanmış Groq kuruluşuna ait `GROQ_API_KEY` ve doğrulanmış kaynak notları gerekir. `YOUTUBE_DATA_API_KEY` video metadata zenginleştirmesi, `PEXELS_API_KEY` tematik görsel araması etkinleştirilirse gerekir. Anahtarlar sunucu ortamı veya GitHub Actions Secrets ile saklanır. Zamanlanmış iş ve Groq kapalıdır.

### Faz 03.1 · Sağlayıcı ve yayın inceleme durumu

5 Aralık 2026 yerel kanıtı. Mevcut arşivde 36 kaynak kaydı ve 31 yayımlanmamış kayıt bulundu. Yerel koruma denemesinde Groq 0 istek, Pexels 0 istek, 0 yeni taslak ve 0 yayın önerisi. İş 12 ms sürdü ve mevcut yerel arşivi kullandı. Bu süre Actions tahmininde kullanılmaz. Pexels en çok üç tematik arama yapar ve sonuçları inceleme metadatası olarak tutar. Onaylı yerel medya yedekte kalır.

GitHub repo secret adları GROQ_API_KEY ve PEXELS_API_KEY. Varsayılan master dalında iş akışı kayıtlı olmadığı için workflow_dispatch başlatılamıyor. Bu aşama yalnız özellik dalı checkpoint'ini yetkilendirir. Zamanlama ve yayın kapalı. Sağlayıcı anahtarları ve varsayılan dal için ayrı yetki gelince ilk manuel işte istek, token, job süresi, artifact, hata ve değişmeyen veri davranışı kayda alınacak. [GitHub manuel çalıştırma koşulu](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

node tools/site.mjs --editorial-review ile /_automation/ adresinde gerçek Groq taslakları (varsa) ve ayrı video aday kataloğu açılır. İnceleme dosyası content/video-review.json. Önceki resmî Atom kanıtındaki 16 adaydan Microsoft Azure/NVIDIA veri merkezi, NVIDIA GTC ve Apple erişilebilirlik videoları seçildi. 1–2 Aralık yayın tarihleri Atom'dan, kanal ve gömme adresleri YouTube oEmbed'den doğrulandı. Süre ve video akışının oynatılması doğrulanmadı. Onaylı content/videos.json kataloğu korunur. LoopWords proje kartı ve duyuru görseli, sahibi tarafından istenen gerçek Logo2 kopyasını kullanır.

Checkpoint sonrası kanıt. GitHub phase-03/automation 0ac3ec105a53742fcb649989571ebcaa662c9960. Workflow dispatch HTTP 404. Tüketilen runner dakikası 0, ölçülen runner süresi ve Actions artifact'i yok. Yerel inceleme http://localhost:5107/_automation/ HTTP 200. Proje, LoopWords duyurusu ve onaylı video sayfası HTTP 200. Yayın paketi derlendi. Review rotası ve video aday JSON'u paket dışında.

## Faz 03.2 · Pixabay ve ilk tam makale denemesi

Faz 03.1'deki Pexels ve YouTube Data API planı tarihsel kayıttır. Uygulama Pixabay ve anahtarsız resmî YouTube Atom/oEmbed kullanır. GitHub repository secret adları GROQ_API_KEY ve PIXABAY_API_KEY; adlar doğrulandı. Anahtarların bağlı olduğu hesapların Free durumu sahibi tarafından sağlayıcı panellerinde teyit edilmeli.

Pixabay varsayılanı 100 istek/60 saniye. Arama yanıtı 24 saat önbellekte kalır. API'nin gerekli key parametresi yalnız doğrudan sunucu tarafı HTTPS isteğinde bulunur. İstek adresi, hata gövdesi ve anahtar rapora, frontend'e veya artifact'e yazılmaz. İzinli HTTPS adresinden boyut ve süre sınırıyla tek görsel indirilir. FFmpeg, metadata'yı kaldırıp eni en çok 960 piksel olacak şekilde WebP üretir. Orijinal ara dosya silinir. Görsel yerel inceleme adresinden sunulur. Fotoğrafçı, kaynak, lisans, tematik alt metin ve makale ilişkisi kaydedilir. Tematik adayın uygunluğu, görsel alt metni ve haklar editoryal inceleme bekler. Yerel kategori görseli yedekte kalır. Sistematik indirme yapılmaz. [API ve kota](https://pixabay.com/api/docs/) · [İçerik lisansı](https://pixabay.com/service/license-summary/)

editorial-test kapsamı doğrulanmış OpenAI, Cloudflare ve AWS kaynak notlarıyla çalışır. Her haber için bir Groq çağrısı ve üç veya dört eşlenmiş TR/EN paragraf beklenir. Kaynak başlığı, tarih ve atıf ayrı korunur. Haber gövdesi yerel detay sayfasında bulunur. Yapısal kontrol olgusal incelemenin yerini almaz. Yeni taslaklar ve bekleyen görsel dosyaları yalnız /_automation/ incelemesinde görünür. Başarılı taslaklar yeniden kullanılır, kısmi sağlayıcı hatası geçerli kayıtları silmez. Eksik görseller sonraki yetkili manuel denemede yeniden aranabilir. Örnek çıktı gerçek sonuç olarak yüklenmez.

Taslak zamanlama: 6 saatte bir tek runner haber, güvenlik ve sistem durumunu toplar. Bu dört günlük çalışmanın ikisi all kapsamıyla resmî video ve GitHub verisini de toplar, diğer ikisi core kapsamındadır. 30 günde 120 runner işi. 1/2/3/5 faturalandırılan dakika varsayımıyla 120/240/360/600 dakika. Bunlar ölçüm değildir. Private GitHub Free 2.000 dakika ve 500 MB artifact kotasından önce hesaptaki diğer işler ve saklama düşülür. Bu repo public ve standart runner kullanır. Tam makale testi en fazla üç Groq isteği, üç Pixabay araması ve üç görsel indirmesi yapar. API erişimi ve runner süresi henüz ölçülmedi. Schedules kapalı. [GitHub Actions kota ve saklama](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Groq Free model kotaları](https://console.groq.com/docs/rate-limits)

Bootstrap PR #3 yalnız varsayılan dal kaydıdır. Birleştirme öncesi Cloudflare Workers & Pages → erdoganozdemir → Settings → Build → Build watch paths altında .github/workflows/editorial-dry-run.yml dosyasının üretimi tetiklemeyeceğini doğrula. Build kontrolü repository kurallarında zorunluysa önce kontrol davranışını sahibin çözmesi gerekir. Bu çalışma build ayarlarını ve routing'i değiştirmedi. [Cloudflare build watch paths](https://developers.cloudflare.com/workers/ci-cd/builds/build-watch-paths/)

### Faz 03.2 · Bootstrap sonrası

PR #3 master üzerinde d76666e04fb3e5cfdd141b4bfcdfdafd6ab63a70 ile birleşti. Cloudflare workflow hariç tutmasına rağmen üretim build'i tetiklendi (sahip paneli: Ready, 42 s, Worker d7ac14dd). Ana sayfadaki build kimliği 472a5951-5cbb-4f66-9539-423159907e42. Master farkı yalnız workflow kaydıdır. Actions workflow kaydı 441439453 etkin. Üretim ayarları ve routing bu çalışmada değiştirilmedi.
