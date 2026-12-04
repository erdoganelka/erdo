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

Bu fazda RSS toplama, Groq kullanımı, zamanlanmış workflow ve otomatik haber yayını kapalıdır. Kullanılan hizmetler Free planla ve ek aylık maliyet $0 hedefiyle sınırlandırılır.
