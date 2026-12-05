# Cloudflare mimarisi

## Kişisel site

Workers Free ve Workers Static Assets kullanılır. /, /blog/ ve makaleler tek varlık paketinden sunulur. Çalışma zamanında Worker kodu, Functions veya veritabanı gerekmez. Cloudflare yeni statik projeler için Workers öneriyor. [Cloudflare Pages](https://developers.cloudflare.com/pages/) · [Static Assets](https://developers.cloudflare.com/workers/static-assets/)

Kaynak HTML, CSS ve PNG doğrudan sunulabilir. Node betiği yalnızca dağıtım paketini oluşturur. .cloudflare-assets deposunun içeriğiyle sınırlı yayın sayesinde belgeler ve Git verileri dışarıda kalır. wrangler.jsonc dosyasında özel alan adı yoktur ve workers.dev üretim URL'si kapalıdır. Cloudflare'ın varsayılan HTML yönlendirmesi devre dışı bırakıldı. Paket, canlı sistemde ölçülen /blog → /blog/ 301 ile .html adreslerini ve ölçülen uzantısız adresleri birlikte korur. Diğer makalelerin uzantısız karşılıkları aynı örüntüyle hazırlandı ve staging aşamasında canlı siteyle karşılaştırılacaktır. [HTML handling](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/) · [Redirects](https://developers.cloudflare.com/workers/static-assets/redirects/)

Netlify kaynağındaki /blog → /blog/index.html 200 dosya kuralı Cloudflare sözdizimiyle uyumlu. Canlı öncelik farklı olduğundan üretilen kural 301 davranışını izler. HTML'de göreli bağlantılar ve harici HTTPS bağlantıları var. Canonical etiketi, robots.txt, sitemap, netlify.toml ve serverless işlev bulunmadı. Google Fonts, Unsplash, LinkedIn, GitHub ve mailto/tel bağlantıları korunur. Hakkımda formu JavaScript ile başarı metni gösterir ve mesaj göndermez.

## LoopWords

Ayrı GitHub deposu ve ayrı Worker ile dağıtılır. Kişisel Worker alan adının Custom Domain origin'i olur. LoopWords için o hostname üzerinde `erdoganozdemir.com/loopwords/*` Route tanımlanır. Route, Custom Domain'den önce çalışır. Uygulamanın HTML, varlıklar, derin bağlantılar ve varsa API kökü /loopwords/ öneki altında doğrulanır. Öneksiz son eğik çizgi isteği /loopwords → /loopwords/ olarak ayrı bir kesin eşleşme kuralıyla 301 döner. Böylece /loopwords-other gibi yollar kişisel siteye kalır. Route kaldırılırsa trafik kişisel siteye döner. Uygulamanın teknik gereksinimleri bu görevde incelenmedi. [Workers Routes](https://developers.cloudflare.com/workers/configuration/routing/routes/) · [Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

## Free plan ve dağıtım

| Hizmet | 4 Aralık 2026 itibarıyla doğrulanan sınırlar |
| --- | --- |
| Workers Static Assets | Statik istekler ücretsiz ve sınırsız, sürüm başına 20.000 dosya, dosya başına 25 MiB. |
| Workers Free | Hesap genelinde günde 100.000 Worker kodu isteği, istek başına 10 ms CPU. |
| Workers Builds Free | Ayda 3.000 derleme dakikası, 1 eşzamanlı derleme, 20 dakika zaman aşımı. |
| Pages Free | Ayda 500 derleme, 1 eşzamanlı derleme, 20 dakika zaman aşımı. 20.000 dosya, dosya başına 25 MiB, proje başına 100 özel alan adı. Statik istekler ücretsiz ve sınırsız. Functions çağrıları Workers Free kotasını paylaşır. |

Workers Free başlatmak için kredi kartı gerekmez. GitHub entegrasyonu, üretim ve PR preview tetikleyicileri, HTTPS özel alan adı ve sürüm rollback desteği vardır. Pages de GitHub entegrasyonu, preview, özel alan adı ve önceki üretim dağıtımına rollback sunar. Pages apex bağlamak için Cloudflare zone gerekir. Workers Custom Domain sertifikası Cloudflare tarafından sağlanır ve Free zone Universal SSL destekler. [Planlar](https://www.cloudflare.com/plans/developer-platform/) · [Kart gereksinimi](https://www.cloudflare.com/products/workers/) · [Workers limitleri](https://developers.cloudflare.com/workers/platform/limits/) · [Statik varlık fiyatlandırması](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) · [Workers Builds limitleri](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) · [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Workers rollback](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/) · [Pages limitleri](https://developers.cloudflare.com/pages/platform/limits/) · [Pages fiyatlandırması](https://developers.cloudflare.com/pages/functions/pricing/) · [Pages Git](https://developers.cloudflare.com/pages/configuration/git-integration/) · [Pages preview](https://developers.cloudflare.com/pages/configuration/preview-deployments/) · [Pages özel alan adları](https://developers.cloudflare.com/pages/configuration/custom-domains/) · [Pages rollback](https://developers.cloudflare.com/pages/configuration/rollbacks/) · [Universal SSL](https://developers.cloudflare.com/ssl/edge-certificates/universal-ssl/)
## Teknoloji Araçları

12 araç ve katalog tools/render-tools.mjs tarafından mevcut sayfa üreticisinden statik HTML olarak oluşturulur. Tek dilli canonical URL ve statik Türkçe metadata kullanılır, İngilizce içerik ve sayfa başlığı mevcut dil kontrolüyle aynı URL üzerinde çalışır. Üretim sitemap'i otomatik olarak 13 rotayı içerir. Statik varlık allowlist'i üç yerel araç dosyasını ekler. Aynı tools/site.mjs derlemesini kullanan editoryal workflow gelecek yayınlarda araçları da paketler.

portal/tool-logic.mjs hesaplamaları ve dönüşümleri, portal/tools-center.js form, sonuç, kopyalama ve indirme davranışını, portal/tools-center.css görünümü taşır. Girdiler tarayıcı belleğinde kalır. Form alanlarının sunucuya gönderilen adları yoktur. Girdi veya sonuç için telemetry, ağ isteği ve depolama kullanılmaz. Sayfadan ayrılma form ve sonuçları temizler. Kullanıcının açıkça yaptığı kopyalama/indirme tarayıcının yerel işlevidir. JSON çıktısı metin olarak gösterilir ve sayı yazımı korunur. Yeni bağımlılık veya CSP değişikliği yoktur.

SHA yerel dosya sınırı 16 MiB. JSON dosyaları 256 KiB UTF-8 ile sınırlı. Parola gücü sezgiseldir. IP sınıflandırması kayıt tabanlıdır ve ağ erişimini ölçmez. RAID ve yedekleme tahminleri üreticiye özel kapasiteyi veya performansı garanti etmez. Parola üretimi, UUID üretimi, SHA ve pano için modern tarayıcı ile güvenli bağlam (HTTPS veya localhost) gerekir. [IANA IPv4](https://www.iana.org/assignments/iana-ipv4-special-registry) · [IANA IPv6](https://www.iana.org/assignments/iana-ipv6-special-registry)

## Faz 05.1 · Siber Güvenlik Merkezi

Toplayıcı resmi NVD, CISA ve FIRST verisini CVE kimliğiyle birleştirir. Statik derleme dört merkez sayfasını, CVE detaylarını, yerel keşif indeksini ve portal HTTP başlıklarını üretir. Editoryal build aynı giriş noktasını kullandığından güvenlik rotaları editoryal içeriğin yanında kalır. Kaynaklar, kullanım ve çalışma sınırları [SECURITY_INTELLIGENCE.md](SECURITY_INTELLIGENCE.md) dosyasındadır.

## Faz 05.2 · Üretici duyuruları

`tools/collect-advisories.mjs`, üretici yanıtlarını `tools/advisory-data.mjs` ile normalleştirir ve son geçerli üretici görünümünü `content/advisory-snapshot.json` içine atomik yazar. Sürüm ve kanal satırları aynı kapsam içinde kalır. `tools/render-advisories.mjs`, güvenlik merkezinin ortak navigasyon ve üretici kimliğini kullanır. Yalnız keşif ekranları ortak yerel indeksi ister. CISA KEV eşlemesi mevcut güvenlik snapshot’ından, iç CVE bağlantıları mevcut statik rotalardan gelir. Editoryal akış veriyi yeniden toplamadan aynı paket giriş noktasından üretir.
