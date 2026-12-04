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
