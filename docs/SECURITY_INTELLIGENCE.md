# Siber Güvenlik Merkezi · Faz 05.1

## Resmi veri ve kullanım

- NIST NVD API 2.0, kimliksiz kullanımda 30 saniyede beş istek. 24 saatlik pencere en fazla 2.000 sonuç, ayrıca en yeni 90 KEV için bir toplu istek. NVD API ibaresi arayüzde yer alır. [Kullanım ve atıf](https://nvd.nist.gov/developers/start-here) · [CVE API](https://nvd.nist.gov/developers/vulnerabilities)
- CISA KEV resmi JSON kataloğu tek istekte doğrulanır. Kaynak adı ve bağlantısı gösterilir. BOD 22-01 süreleri kapsam dahilindeki ABD federal kurumlarına özeldir. [Katalog](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) · [Direktif](https://www.cisa.gov/binding-operational-directive-22-01)
- FIRST EPSS ücretsiz, kayıtsız erişim sağlar ve atıf ister. CVE parametresi 2.000 karakterle sınırlı. En fazla üç adet 90 kimlikli API isteği kullanılır. Doğrulanmış genel sayısal kota varsayılmadı. Resmi günlük CSV dağıtım URL’si bu ortamda boş çıktı verdi. [API](https://api.first.org/epss/) · [Veri ve atıf](https://www.first.org/epss/data.html)
- CVSS 4.0, 3.1, 3.0 ve 2.0 önceliklidir. Aynı sürümde Primary, sonra NVD, sonra alfabetik kaynak sırası. Sürüm, skor, vektör ve kaynak birlikte tutulur. EPSS önce son 90 KEV, ardından NVD'den en çok 180 kayıt için sorgulanır. Yanıtsız puanlar boş kalır. NVD CPE ürün/sürüm eşleşmeleri için koşullu kapsamı resmi kayıttan doğrulayın.
- İlk paket 2.623 benzersiz CVE, NVD penceresinde 831 ham kayıt, tam 1.814 KEV, 90 NVD KEV zenginleştirmesi ve 270 sorgudan 90 EPSS puanı içeriyor. İlk geçerli paket toplam 6 kaynak isteğiyle oluştu. Geliştirme ve tanıda ayrıca 7 istek yapıldı. Tüm çağrılar anahtarsız ve AI kullanımı sıfır.

## Üretici kaynakları ve marka

| Aday | Sonraki faz değerlendirmesi |
| --- | --- |
| [Microsoft MSRC](https://msrc.microsoft.com/update-guide/) | Resmi Update Guide. Makine erişimi ayrıca doğrulanmalı. |
| [Cisco PSIRT](https://developer.cisco.com/docs/psirt/authentication/) | OAuth ve uygulama kaydı gerektiriyor. |
| [Fortinet PSIRT](https://www.fortiguard.com/psirt) | Resmi aday. Bu ortamda erişim doğrulanamadı. |
| [VMware / Broadcom](https://support.broadcom.com/web/ecx/security-advisory) | Resmi portal erişim kısıtı gösterdi. Makine erişimi ve yeniden kullanım doğrulanmalı. |
| [GitHub Advisory Database](https://github.com/github/advisory-database) | CC BY 4.0. Mevcut haber akışından bağımsız ayrıntılı kaynak adayı. |
| [OSV](https://google.github.io/osv.dev/api/) | Resmi toplu sorgu API’si mevcut. Lisans veri sağlayıcısı düzeyinde değerlendirilmeli. |
| [Ubuntu USN](https://github.com/canonical/ubuntu-security-notices) | Canonical OSV JSON ve OpenVEX sağlıyor. |

Başlık ve üretici kartlarında özgün yerel SVG var. Resmi logo kullanılmadı. Microsoft yayın rehberinde logo kullanımı sınırlı; GitHub izinli logolar için bağlama ve ikincil yerleşime bağlı kurallar yayımlıyor. Diğer hedef markalar için bu kullanımda izinli resmi varlık doğrulanmadığından marka adı ve ürün kategorisi çizimi kullanıldı. [Microsoft](https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks/publications) · [GitHub](https://brand.github.com/foundations/logo)

## İşletim

Toplama: **node tools/collect-security.mjs**. Geçerli snapshot altı saatten yeniyse ağ çağrısı yapılmaz. **--force** yeniden toplar, **--enrich-kev** son KEV kayıtlarını NVD ile zenginleştirir. Kaynak başına iki deneme, 40 sn zaman aşımı ve 20 MB sınırı var. Hata önceki geçerli kayıtları korur. Son hata kaynakları işaretlenir. Arayüz 48 saatten eski snapshot için uyarı verir.

05.4 önerisi, altı saatte bir mevcut editoryal hazırlık job’una tekil ve kilitli bir toplama adımı eklemektir. Yalnız veri değişikliği ve doğrulama başarılıysa sonraki yetkili yayın paketine dahil edilmeli. İlk ay 120 turda 720, her isteğin bir kez tekrarlandığı üst sınırda 1.440 kaynak isteği. Ayrı standart Linux hazırlığı yapılırsa 1–2 dakika varsayımıyla 120–240 ek runner dakikası. Mevcut editoryal hazırlıkla ortak çalışırsa job sayısı değişmez. En fazla 120 ortak Cloudflare build, ayrı güvenlik build’i sıfır. Üretim süreleri ölçülmedi. [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Cloudflare Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)

## HTTP başlıkları ve yayın kapısı

Portal bir JavaScript Worker giriş noktası olmadan Static Assets üzerinden yanıt veriyor. Build, portal asset paketine CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy ve Permissions-Policy ekler. İki eski blog betiğine ve iki sabit dil düğmesi işleyicisine yalnız SHA-256 içerik hash’i ile izin verilir. Eski blogun inline style öznitelikleri ve Google Fonts ile Unsplash kaynakları korunur. YouTube yalnız tıklamayla youtube-nocookie.com üzerinden yüklenir. Önceden etkin Cloudflare performans kaynağı korunur. Keşif sorgusu tarayıcıda çalışır.

HSTS beklemede. Ortak hostta tüm yolları etkiler ve tarayıcıda kalıcıdır. Yayından önce HTTPS kapsamı doğrulanmalı ve kısa max-age ayrı kararla değerlendirilmelidir. Preload veya includeSubDomains eklenmedi. Yerel portal Worker LoopWords içeriğini sunmaz. Ayrı canlı LoopWords yolunun kapsamı üretim yayınında tekrar doğrulanmalıdır.

Son master, editoryal medya, Cloudflare PR Preview, gerçek HTTP başlıkları, araçlar, TV tıklamayla yükleme, mobil ve canlı LoopWords doğrulanmadan üretim yayını yapılmamalı. Yeni güvenlik cron’u sonraki faza kadar kapalıdır.

## Yerel doğrulama · 5 Aralık 2026

Snapshot 2.154.475 bayt, keşif indeksi 1.455.604 bayt ve gzip ile 276.047 bayt. Derleme 2.720 dosya ve yaklaşık 28 MB. Yerel Edge ölçümünde indeks 80 ms, 20 satırlık ilk görünüm yaklaşık 270 ms. Bunlar yerel tek ölçümdür. Dört veri testi, taklit kaynak kesintisinde iki deneme ve önceki snapshot’ın korunması, Cloudflare yerel Worker başlıkları ve CVE yönlendirmeleri geçti. TR/EN, açık/koyu, 390 px mobil, sıralama, filtre, sayfalama, boş sonuç, grafik dönemi, üretici bağlantıları ve eski blog dil düğmeleri Edge’de hatasız çalıştı. YouTube iframe’i tıklamayla oluşturuldu. Video oynatma ve fiziksel mobil cihaz testi bekliyor. Çevrimdışı editoryal derleme 10 onaylı makaleyi korudu, sıfır sağlayıcı çağrısı yaptı. Ayrı canlı LoopWords yolu HTTP 200 ve kendi CSP başlığıyla yanıt verdi.

## Faz 05.1B · Görsel kimlik ve performans

GitHub ve Proxmox resmi basın paketlerinin açık/koyu SVG sürümleri byte düzeyinde değiştirilmeden yerel pakete eklendi. Logolar Devre işaretine göre ikincil konumda ve doğrudan ilgili üreticinin resmi sitesine bağlanır. Kart başlığı ve kartın geri kalanı CVE filtresini açar. Eşleşen satırlarda üreticiye özgü, yerel kategori çizimleri kullanılır. [GitHub kılavuzu](https://brand.github.com/foundations/logo) · [Varlık paketi](https://brand.github.com/GitHub_Logos.zip) · [Proxmox kılavuzu](https://www.proxmox.com/en/about/company-details/media-kit) · [Varlık paketi](https://www.proxmox.com/images/proxmox/logos/proxmox-logo-pack.zip)

Microsoft ve Cisco’nun genel üçüncü taraf logo kullanımı sınırlı. Apple ve Google için bu kart kullanımını kapsayan logo izni doğrulanamadı. Canonical, Cloudflare, Red Hat, VMware/Broadcom, Fortinet, Veeam, Commvault ve Palo Alto Networks için kılavuz veya basın varlıkları mevcut; bu keşif bağlamını kapsayan logo yeniden kullanım koşulu doğrulanamadı. Bu 12 kartta marka işaretinden bağımsız, ürün kategorisine özel özgün çizim kullanılır. [Microsoft](https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks/publications) · [Cisco](https://www.cisco.com/c/en/us/about/brand-center/logo-usage-guidelines.html) · [Apple](https://www.apple.com/legal/intellectual-property/guidelinesfor3rdparties.html) · [Google](https://about.google/brand-resource-center/guidance/) · [Canonical](https://canonical.com/legal/intellectual-property-policy) · [Cloudflare](https://www.cloudflare.com/trademark/) · [Red Hat](https://www.redhat.com/en/about/trademark-guidelines-and-policies) · [VMware](https://news-editor.broadcom.com/wp-content/uploads/2021/09/vmware-logo-guidelines.pdf) · [Fortinet](https://www.fortinet.com/corporate/about-us/newsroom/press-kit) · [Veeam](https://www.veeam.com/company/brand-resource-center) · [Commvault](https://www.commvault.com/ip) · [Palo Alto Networks](https://www.paloaltonetworks.com/company/press-kit)

Güncel derlemede 2.739 dosya ve yaklaşık 29 MB. Worker HTTP yanıtındaki gzip gövde 276.047 bayt. Edge toplam transfer ölçümü 276.347 bayt. İndeks yalnızca CVE/KEV keşfinde istenir. Free sınırı Worker sürümü başına 20.000 statik dosya ve dosya başına 25 MiB. Sürüm büyümesini kontrol etmek için mevcut pencere ve toplama üst sınırları korunur. [Cloudflare limitleri](https://developers.cloudflare.com/workers/platform/limits/)

320, 390, 768, 1280 ve 1440 px tarayıcı doğrulaması, iki tema, iki dil, filtre temizleme, aktif filtre sayısı, mobil kapalı filtreler, ilk ekranda sonuç ve Escape ile menü odak dönüşü geçti. Ciddiyet metninin ölçülen en düşük kontrastı 5,03:1, keşif düğmesi 9,93:1. Önceki veri paketi yeniden toplanmadı. HSTS kararında ve yayın otomasyonunda değişiklik yok.

## Faz 05.2 · Üretici güvenlik duyuruları ve yama istihbaratı

Yerel yollar `/security/advisories/`, `/security/patches/`, `/security/patches/microsoft/` ve 79 ayrı duyuru detay sayfası. 5 Aralık 2026 snapshot’ında 72 duyuruda yama kanıtı var, 7 duyuruda durum bilinmiyor. 6 duyuru mevcut CISA KEV snapshot’ındaki CVE’lere bağlı. Üretici filtreleri aynı kaynak anahtarını kullanır. Kaynak, yerel kayıt tarih aralığı, son başarılı çekim ve son hata ayrı gösterilir. İngilizce resmi başlıklar korunur ve doğrulanmış dillerde etiketlenir. Resmi ürün, kanal veya sürüm kanıtı olmadığında alan boş kalır. Otomatik yama indirme ve kurulum yok.

| Etkin kaynak | Duyuru | Yama mevcut | Kapsam |
| --- | ---: | ---: | --- |
| [Microsoft MSRC CVRF 3.0](https://github.com/Microsoft/MSRC-Microsoft-Security-Updates-API/blob/main/docs/swagger.yaml) | 39 | 32 | Kasım aylık belgesinden 35 öncelikli CVE, erken Aralık belgesinden 4 CVE. CVRF VendorFix ve ürün kimliğine göre build. |
| [Canonical USN](https://ubuntu.com/security/notices) | 20 | 20 | 30 günlük filtre içinde son 20 kamuya açık USN, kapsam 3–4 Aralık. Düzeltme Ubuntu sürümü ve varsa paket kanalıyla saklanır. |
| [Red Hat CSAF](https://access.redhat.com/security/data) | 20 | 20 | 30 gün sorgusu ve son 20 RHSA, kapsam 3–4 Aralık. Bir kayıt için ayrıntılı CSAF, diğerlerinde yayınlanmış paket kanıtı. |

Kasım aylık CVRF belgesi 10 Kasım 2026 tarihli. Kaynak belgedeki 3.002 benzersiz CVE, 154 kritik, 1.607 yüksek/önemli, 4 KEV eşleşmesi ve 642 etkilenen ürün, tüm belgeye ait toplamlardır. Erken Aralık belgesi 3 Aralık tarihli, 4 CVE içeriyor ve aylık Patch Tuesday olarak etiketlenmiyor. Ekim ve diğer tarihsel belgeler toplanmadı. KEV yokluğu istismar edilmediği anlamına gelmez.

| Değerlendirilen kaynak | Bu fazın sınırı |
| --- | --- |
| [Cisco PSIRT](https://developer.cisco.com/docs/psirt/authentication/) · [RSS](https://sec.cloudapps.cisco.com/security/center/rss.x?i=44) | Yapısal openVuln OAuth gerektiriyor. Kamuya açık RSS, kapsamlı ürün ve düzeltme matrisi için henüz doğrulanmadı. |
| [Fortinet PSIRT](https://www.fortiguard.com/psirt) | Resmi duyuru aday. Yapılandırılmış ürün/sürüm ve güncelleme eşlemesi denenmedi. |
| [Broadcom / VMware](https://blogs.vmware.com/security/2024/05/where-did-my-vmware-security-advisories-go.html) | Kamuya açık advisory listesi duyuruluyor, bu fazda doğrulanmış makine erişimi ve sürüm eşlemesi yok. |
| [Veeam güvenlik akışı](https://www.veeam.com/services/open/kb/security-feed) | Akış bu incelemede erişilebilir olarak doğrulanamadı. |
| [Commvault Security Center](https://www.commvault.com/blogs/bringing-trust-to-cve-disclosures) | Kamuya açık duyuru var. Programatik erişim ve sürüm alanları doğrulanmadı. |
| [Palo Alto Networks](https://security.paloaltonetworks.com/) | Resmi duyuru dizini var. Yapılandırılmış kayıt alımı ve düzeltme kapsamı doğrulanmadı. |
| [Google Android](https://source.android.com/docs/security/bulletin) · [Apple Security Releases](https://support.apple.com/en-us/100100) | Resmi HTML bültenleri mevcut. Bu fazda kapsamı koruyan makine okuyucu eklenmedi. |
| [Proxmox](https://pve.proxmox.com/pve-docs/pve-admin-guide.html) | Ürün güncelleme belgeleri var. Ayrı resmi ve güvenilir duyuru akışı doğrulanmadı. |

İlk veri incelemesi 7 HTTP kaynak isteği kullandı, biri yanlış Microsoft belge kimliği için 404. Geçerli paket 6 başarılı yanıta dayanıyor. İndeks tarafından bildirilen doğru belge kimliği kullanılıyor. Toplayıcı anahtarsız ve ücretsiz uçları çağırır. `node tools/collect-advisories.mjs` çalıştırılabilir. Altı saatlik geçerli snapshot ile istek sayısı sıfır. `--force` yeni toplama yapar, `--cached` yerel inceleme yanıtlarını tekrar kullanır. HTTP zaman aşımı Ubuntu ve Red Hat için 18 saniye, MSRC belgeleri için 32 saniye. İstek başına en fazla bir tekrar, Microsoft belgesi için 32 MB, diğer yanıtlar için 4 MB sınırı var. Üreticinin başarısız veya boş yanıtı önceki kaydı kaldırmaz. Normal bir toplamada en fazla altı istek. Üreticiler için doğrulanmış sayısal kota veya tüm metinleri yeniden yayımlama izni varsayılmadı. Gösterim değişmez resmi başlıklar, ürün/sürüm gerçekleri, sınırlı resmi talimatlar ve kaynak bağlantılarıyla sınırlıdır.

Yeni programatik güvenlik toplama zamanlaması kapalı. Faz 05.4 öncesinde önbellek yaşam döngüsü, kaynak başına erişim koşulları ve gerçek Actions süresi doğrulanmalı. HSTS ve LoopWords yalıtımı aynı kalır. [Cloudflare Free statik sınırları](https://developers.cloudflare.com/workers/platform/limits/)

Altı odaklı veri testi ve çevrimdışı editoryal build geçti. Edge’de filtreler, arama, sayfalama, temizleme, TR/EN, iki tema, 320/390 px görünüm ve iç CVE bağlantısı doğrulandı. Tarayıcıda sağlayıcıya HTTP isteği görülmedi. Yerel Worker CSP’yi korudu ve mevcut güvenlik, Tools, haber ve proje rotaları HTTP 200 döndürdü. Toplam paket 31.867.345 bayt ve 2.830 dosya. Faz 05.1’e göre 1.691.250 bayt ve 84 dosya eklendi. En büyük tek dosya 1.930.475 bayt, yerel keşif indeksinin gzip transferi 14.231 bayt. Fiziksel mobil ve üretim dağıtımı testi bekliyor.

### Faz 05.2B · Görsel düzenleme ve Microsoft belge sayımı

**HUMAN_APPROVED.** Sahip Faz 05.2 ve 05.2B üretim yayınını onayladı. Yayın öncesi canlı commit `bc4914d769d1115a3d35bb59d157432269b66bbd`, Cloudflare build `09f9a987-ac71-445a-a6ce-9c9c509d9979`.

[PR #10](https://github.com/erdoganelka/erdo/pull/10), yayın commit’i `cf2ae4f3ca1a31322bb84231e7e2869fc5eebd02` ve master merge `2638fa7a388ddb35567333d2e1ffdcc2f5903da1`. Cloudflare önizleme build’i `c448db94-6415-44a2-bc0f-9978f9e7c073` başarılı. Çevrimdışı editoryal build, on makalelik mevcut yayın arşivini korudu. Paket 2.830 dosya ve 31.933.742 bayt. Yayında veri sağlayıcısı çağrılmadı.

Cloudflare üretim build’i `186b79e6-1848-4b39-91c9-2e91599b2c82` başarılı. Canlı HTML aynı build ve master SHA’yı gösterdi. Worker Version UUID veya ayrı deployment kimliği erişilebilir kayıtlarda doğrulanamadı. 67 canlı rota ve dosya HTTP 200 döndürdü. Microsoft, Ubuntu ve Red Hat detayları, sitemap, arşiv, Technology Tools, Radar, Videos, Projects, portal CSP başlıkları ve LoopWords’ün ayrı CSP’si doğrulandı. Edge’de arama, üretici ve KEV filtreleri, sayfalama, CVE bağlantıları, TR/EN, iki tema, mobil menü, yerel logolar ve Microsoft ürün araması çalıştı. Fiziksel mobil cihaz testi yapılmadı.

Canlı duyuru ve CVE indeksleri yerel yayın paketinin SHA-256 değerleriyle eşleşti. 79 duyuru, 72 yama kanıtı, 7 bilinmeyen yama durumu, 6 KEV bağlantısı; 2.623 CVE ve 1.814 KEV. Kasım belgesi 3.002 benzersiz CVE, 642 ürün adı, 646 kaynak ürün kimliği ve 35 yerel duyuru. Aralık erken yayını ayrı. Editoryal workflow etkin ve onaylı. Güvenlik toplama zamanlaması ve HSTS kapalı.

Güvenli geri dönüş için `git fetch origin master` çalıştır, güncel `origin/master` tabanından ayrı bir geri dönüş dalı oluştur ve `git revert -m 1 2638fa7a388ddb35567333d2e1ffdcc2f5903da1` çalıştır. Dalı gönderip `master` hedefli PR aç, kontrollerden sonra otomatik Cloudflare dağıtımını ve canlı rotaları doğrula. Bu yöntem sonraki editoryal commit’leri korur. Acil Worker geri dönüşü gerekiyorsa Cloudflare Deployments ekranında yukarıdaki önceki SHA ve build ile eşleşen Worker sürümünü seç. Bu işlem daha sonra yayımlanan içerikleri de geçici olarak geri alabilir.

Kasım ayının önbellekteki özgün CVRF yanıtı 3.002 geçerli kayıtta 3.002 benzersiz CVE kimliği içeriyor. 46.071 threat, 29.836 remediation ve 22.478 affected-product satırı CVE toplamından bağımsız. Her CVE en yüksek bildirilen ciddiyeti ile bir kez sayılır. Sonuç 154 kritik, 1.607 yüksek/önemli, 944 orta, 206 düşük ve 91 bilinmeyen. Ürün kapsamı 646 farklı kaynak kimliğinden gelen 642 benzersiz FP ürün adıdır. KEV eşleşmesi mevcut yerel CISA snapshot’ında 4.

Belgede 2024 kimlikli üç, 2025 kimlikli iki CVE var. 1.800 CVE kaydında belge başlangıç gününden sonraki revizyonlar bulunuyor. CVE kimlik yılı veya revizyon tarihi ilk yayın tarihi değildir. 3.002 kaydın hiçbirinde CVRF tarafından belirtilmiş CVE yayın tarihi bulunmadığı için Kasım’da ilk yayımlanan CVE sayısı hesaplanmadı. 35 yerel duyuru sayfası yalnız inceleme seçkisi. Erken Aralık ayrı yayın kartında gösterilir.

Snapshot yeniden toplanmadı. Yalnız CVRF özet metrikleri ve izinli Canonical kısa açıklamaları önbellekten eklendi. Ürün/sürüm, paket/kanal ve yama eşleşmeleri korundu. Microsoft ve Red Hat özgün kategori görsellerini, Ubuntu mevcut yerel gerçek logosunu kullanıyor. KB bağlantıları aynı KB kimliğinde birleştirilir. [Marka manifesti](VENDOR_BRANDS.md)

Sekiz odaklı test ve statik production build geçti. Edge’de 320, 390, 768 ve 1440 px genişliklerde iki tema, iki dil, ürün araması, duyuru filtreleri, sayfalama ve CVE bağlantıları kontrol edildi. Yerel HTTP yanıtında CSP ve mevcut dört güvenlik başlığı doğrulandı. Paket 31.933.742 bayt ve 2.830 dosya. Üretim ve fiziksel mobil test bekliyor. Editoryal otomasyon, güvenlik toplama, HSTS ve LoopWords ayarları bu görevde değişmedi.

## Faz 05.1C · Üretici doğruluğu ve yayın hazırlığı

**HUMAN_APPROVED.** Sahip, Faz 05.1 ve görsel revizyonlarının üretim yayınını onayladı. Yayın öncesi canlı commit `9c3ef2261c78551959a3e5ece055392a80bff40b`, Cloudflare build `526a858a-c7d2-4c09-8429-79e7ffbc945b`.

### Yayın kaydı · 5 Aralık 2026

[PR #9](https://github.com/erdoganelka/erdo/pull/9), yayın commit’i `8889df5aa06fe779bb85141a26201e1e92ea2ae7` ve master merge `bc4914d769d1115a3d35bb59d157432269b66bbd`. Cloudflare önizlemesi `9cadfe55-e010-4677-a8f5-694a4c959afb` başarılı. 7 test, çevrimdışı editoryal derleme ve 10 makaleli yayın paketi kontrolü geçti. Paket 2.746 dosya ve 30.176.095 bayt, en büyük dosya 1.930.475 bayt. Editorial workflow `active`, `PORTAL_PUBLICATION_ACTIVATION=approved`. Git farkında workflow, haber, proje ve video dosyaları korunuyor.

Cloudflare üretim build’i `09f9a987-ac71-445a-a6ce-9c9c509d9979` başarılı. Canlı HTML bu build’i ve master merge SHA’sını sunuyor. Önceki sürüm kısa süre daha etkin kaldı ve Cloudflare build’i daha sonra tamamlandı. Worker Version UUID, oturum gerektiren Cloudflare Deployments paneli dışında doğrulanamadı.

60 canlı rota ve dosya HTTP 200 döndürdü. Ana sayfa, dört merkez rotası, PHP CVE detayı, Tools, arşiv, makaleler ve medya, Radar, TV, Projects, sitemap ve LoopWords doğrulandı. Mobil menü, klavye odağı, TR/EN, iki tema, keşif araması ve sayfalama, PHP ve Palo Alto filtreleri, kapsam ve tarih bilgileri ile yerel logolar Edge’de çalıştı. Tarayıcı hatası görülmedi. Portal CSP ve diğer dört güvenlik başlığı etkin. LoopWords kendi farklı CSP’sini sunuyor. HSTS ve güvenlik koleksiyonu zamanlaması kapalı. Fiziksel mobil test yapılmadı.

Geri dönüş gerektiğinde `git fetch origin master` çalıştır, güncel `origin/master` tabanından ayrı bir geri dönüş dalı aç ve `git revert -m 1 bc4914d769d1115a3d35bb59d157432269b66bbd` çalıştır. Dalı gönderip `master` hedefli PR aç. Yeni editoryal commit’leri koruyarak gerekli kontrolleri tamamla. Cloudflare otomatik dağıtımı sonrasında canlı SHA, haber rotaları, Tools ve LoopWords doğrulanmalı. Acil Worker geri dönüşü için **Workers & Pages → erdoganozdemir → Deployments** ekranında `9c3ef2261c78551959a3e5ece055392a80bff40b` ve `526a858a-c7d2-4c09-8429-79e7ffbc945b` ile eşleşen sürümü seç. Bu işlem sonraki yayınları da geçici olarak geri alabileceğinden editoryal fark kontrolü gerekli.

Önceki normalizasyon NVD CPE eşleşmelerini tek listeye indiriyor, AND/OR ve negation bilgisini kaybediyor, vulnerable=false platform satırlarını atıyordu. Detay başlığı daha sonra izlenen üreticiler listesindeki ilk eşleşmeyi seçiyordu. Yeni normalizasyon grupları ve bayrakları saklar. Yalnız koşulsuz, pozitif NVD eşleşmeleri doğrudan sayılır. CISA KEV üreticisi varsa önceliklidir. Onunla uyuşmayan NVD CPE kayıtları kaynak grubunda kalır. KEV dışındaki kayıtlarda tek doğrulanabilir doğrudan üretici birincildir. Eski düz liste tek başına üretici veya ürün atfı için yeterli kabul edilmez.

CVE-2026-109618 için bir resmi NVD kaydı alındı. NVD, bağımsız PHP eşleşmelerinin yanında hem bağımsız Palo Alto Networks ve Siemens eşleşmeleri hem de platform şartlı AND grupları içeriyor. CISA KEV, PHP Group / PHP diyor. Birincil üretici ve keşif eşleşmesi PHP. Diğer üreticiler kaynak kapsamı bölümünde korunuyor. Tüm veri yeniden toplanmadı. Daha eski kayıtların ham CPE grupları saklanmadığından ayrıntılı kapsamları resmi NVD kaynağında. [NVD kaydı](https://nvd.nist.gov/vuln/detail/CVE-2026-109618) · [CISA kataloğu](https://www.cisa.gov/known-exploited-vulnerabilities-catalog?field_cve=CVE-2026-109618)

Üretici eşlemesi bulunan benzersiz kayıt sayısı 1.814 kaldı. PHP 5→6, Palo Alto Networks 18→16, Siemens 8→2, Microsoft 393→392. Önceki VMware/Broadcom 33 kaydı VMware 26 ve Broadcom 7 olarak ayrıldı. Genel kapsam 2.623 CVE ve 1.814 KEV. 831 ham NVD kaydı ile UTC yayın penceresindeki 810 kayıt ayrı. Ciddiyeti bilinmeyen kayıt 1.848, EPSS 270 sorguda 90 puan. Eksik puan sıfır değildir. 0,99999 değeri >99,9% olarak biçimlendirilir.

7 odaklı test ve iki temada 320/390/768/1440 px öncelik kartı kontrolü geçti. ProFTPD tek satıra sığıyor. PHP detayı, PHP ve Palo Alto filtreleri, yerel logolar, header doğrulaması, önbellek ve simüle hata, üretim paketi ve 10 makalelik çevrimdışı editoryal build geçti. Paket 2.746 dosya ve 30.176.095 bayt. En büyük dosya 1.930.475 bayt. Ayrı canlı LoopWords HTTP 200 ve kendi CSP başlığıyla, yerel portal Worker 404 ile yanıt verdi. CSP korunuyor. HSTS ortak alan adı onayına, üretim yayını resmi sahip onayı ve PR doğrulamasına bağlı. [Marka manifesti](VENDOR_BRANDS.md)

## Faz 05.3 · Takip Listem

Yerel yol /security/watchlist/. Üretici ve ürün arama, ekleme, ürün ve yerel sürüm notu düzenleme, çıkarma, JSON içe ve dışa aktarma, onaylı temizleme ve beş kişisel yama işareti tarayıcıda çalışır. Ürün kartları, toplam KPI’lar, öncelik listesi ve son yayınlar iki dil ve iki tema kullanır.

Katalog 305 üretici anahtarında 1.251 kaynak ürün etiketi içeriyor. Eşleşme üretici anahtarı ve tam ürün etiketini kullanır. Harf biçimi, boşluk ve CPE alt çizgileri normalize edilir. Kısmi ürün araması yalnızca seçim içindir. Windows ile Windows Server 2025 veya aynı adlı farklı üretici ürünleri birleştirilmez. CPE ürünleri Faz 05.1’in doğrulanmış attribution çıktısından alınır. Koşullu platformlar ve geçmişte grup koşulları kaybolduğu için doğrulanamayan eşleşmeler dahil edilmez. Duyurular ürün bazında etkilenme veya düzeltme kanıtı taşıyan scope satırlarından eşleşir. Birden çok CVE içeren duyuruda ürün–CVE bağı açık kapsam kanıtı ister. Toplam CVE ve duyurular kimliğe göre tekilleştirilir.

Sürüm notu yalnızca yerel kayıttır. Ürün eşleşmesi ve belirsiz sürüm kapsamı ayrı gösterilir. Desteklenen bütün sürüm semantiklerini karşılaştıran bir motor yoktur. Yama kanıtı kurulum doğrulaması değildir. KEV işareti ve EPSS ≥ %10 eldeki CISA/FIRST verisine dayanır. Yayın tarihi bilinmeyen CVE son yayınlara eklenmez. Öncelik sıralaması KEV, ciddiyet, EPSS ve CVE kimliğidir.

Kişisel veriler yalnızca bu tarayıcıdaki localStorage ve kullanıcının oluşturduğu JSON dosyasında saklanır. 50 ürün, 1.000 kişisel işaret ve 128 KiB içe aktarım sınırı var. İçe aktarım şeması geçersizse önceki liste korunur. Tercihler cihazlar arasında eşitlenmez. Sayfa mevcut iki indeks ile kamu kataloğundan seçilen sabit yerel logo kümesini başlangıçta okur. Ürün seçme, sürüm düzenleme, işaretleme, içe/dışa aktarma ve filtre işlemleri yeni ağ isteği yapmaz. Portal güvenlik başlıkları korunur. Takip listesi sayfasındaki ek CSP harici betikleri ve form gönderimini engeller.

Üretim paketi 2.834 dosya ve 32.269.065 bayt. Önceki Faz 05.2B paketine göre 335.323 bayt ek. En büyük dosya 1.930.475 bayt. Üretim veya fiziksel mobil cihaz testi yapılmadı. Haber, güvenlik ve duyuru snapshot’ları yeniden toplanmadı. Faz 05.4, HSTS, yayın otomasyonu ve LoopWords kapsamı değişmedi.

Yedi veri testi geçti. Edge’de ürün arama, ekleme, düzenleme, çıkarma, ürün bazlı kayıt filtresi, yenileme sonrası kalıcılık, yama işareti, JSON dışa ve içe aktarma, geçersiz dosya reddi ve temizleme onayı doğrulandı. TR/EN, iki tema ve 320/390/768/1440 px genişlikler kontrol edildi. İlk yerel yüklemede iki indeksin toplam gzip boyutu 293.213 bayt. Edge’de yerel aktarım süreleri 35 ms ve 24 ms ölçüldü. Kişisel işlemler başlangıçtan sonra yeni HTTP isteği oluşturmadı.

### Faz 05.3 · Son düzenleme ve yayın hazırlığı

Üretici ve ürün seçiminde klavye ve dokunmatik destekli arama kutusu kullanılır. Kişisel yama kayıtları arama ve durum filtresiyle daraltılır, sayfa başına 20 kayıt gösterilir. Bildirimler tema veya dil değişiminden sonra da etkin dilde gösterilir.

Microsoft / Windows örneği yeniden toplanmadan denetlendi. Ham güvenlik snapshot’ında CISA KEV üreticisi tam `Microsoft`, ürün adı tam `Windows` olan 175 benzersiz CVE var. Ekrandaki 175 CVE ile 175 KEV aynı kayıt kümesinden geliyor. Bunların 174’ünde ciddiyet, 174’ünde EPSS puanı yok. Eksik değerlerin ayrı KPI’ları var. CPE kapsamı, tam üretici/ürün eşleşmesi ve belirsiz sürüm durumu korundu.

Yayın öncesi canlı referans `2638fa7a388ddb35567333d2e1ffdcc2f5903da1`, Cloudflare build `186b79e6-1848-4b39-91c9-2e91599b2c82`. Takip listesi ve durum işaretleri bu tarayıcıda yerel kalır. Cihazlar arasında senkronizasyon, cihaz taraması veya sürüm etkilenmesi doğrulaması yoktur. Kapsam yayınlanan snapshot’larla sınırlıdır. Fiziksel mobil cihaz testi bekliyor. Faz 05.4, güvenlik toplama zamanlaması ve HSTS kapalı.

## Faz 05.3A · Veri tazeliği ve ücretsiz toplama planı

| Bölüm | Kök neden ve yerel sonuç |
| --- | --- |
| Cloudflare ve GitHub Status | Radar sürümlenen 4 Aralık snapshot'ını gösteriyor. Mevcut durum toplayıcısı çalışma alanına yazar, bağımsız üretim tazeleme mekanizması yok. Güncel resmî unresolved uçları sırasıyla 1 ve 0 olay verdi. |
| Google Cloud | Aynı tazelik sorunu. Radar doğrulayıcısı büyük harfli meşru olay kimliklerini eliyordu. Resmî feed 8 kayıt verdi ve gerçek olay bağlantısı tarayıcıda doğrulandı. |
| NVD | 5 Aralık snapshot'ı ve başlangıçta yayın tarihine göre 24 saatlik toplama. Sıradaki değişiklikler ve tarihsel düzeltmeler mevcut toplama yolunda düzenli işlenmiyordu. Sınırlı, beş dakika örtüşmeli, en çok iki sayfalı artımlı staging hazırlandı. Tamamlanmamış pencere checkpoint'i ilerletmez. |
| CISA KEV | Sürüm kontrollü tam katalogda 1.814 kayıt. 7 Aralık HTTP kontrolünde CISA hâlâ 4 Aralık tarihli aynı büyüklükte katalog döndürdü. Son deneme ile kaynak yayın tarihi ayrı tutulmalı. |
| FIRST EPSS | Eski paket en çok 270 CVE sorguladı ve 90 puan içeriyor. 2.533 kaydın skoru eksik. API örneğinde 6 Aralık skoru görüldü. Eski veya eksik puan sıfır olarak gösterilmez. |
| Duyurular ve yamalar | Ubuntu, Red Hat ve MSRC'nin 5 Aralık snapshot'ında 20/20/39 kayıt var. Üretim patch görünümü ve Patch Tuesday aynı snapshot'tan türetiliyor. Bu kaynaklar için zamanlı yayın bağı yok. Üç resmî indeks HTTP 200. |
| Radar ve Watchlist | Radar CVE bölümü yalnız onaylı haberlerdeki CVE alanını okuyordu. Radar artık Security Center KEV kayıtlarına bağlanır. Watchlist aynı statik CVE/duyuru indeksleriyle eşleşir. Güncelleme yalnız indeksleri yeniler, tarayıcıdaki ürün ve kişisel durum verilerini korur. |

Mevcut 2.623 kaydın 809'unda birincil üretici ve gösterilebilir ürün yok, 1.848'inde ciddiyet bilinmiyor. Yalnız bir kayıt yapılandırılmış NVD applicability alanına sahip. Eski düz CPE dizileri koşullu eşleşmeleri kanıtlamadığından üretici ve ürün atfı için kullanılmaz. CISA üretici/ürün önceliği korunur. NVD delta tam yapılandırmalarını alır. Yeni KEV veya eksik eski kayıtlara yönelik resmî NVD zenginleştirme için günlük en çok 90 kimliklik bir sıra önerilir. Eşleşmeyen alanlar boş kalır.

### Üretim önerisi ve 30 günlük kota

- **Durum**. Mevcut portal Worker'ında yalnız Radar'ın çağırdığı, aynı kökenli sabit URL ve üç izinli sağlayıcı. Hedef 15 dakika, istek geldikçe tazeleme. Taze ve önceki başarılı veri için farklı TTL'li Cache API anahtarları, cache bulunmazsa statik son geçerli snapshot. 15 dakika içinde bir yenileme aralığı başına üç kaynak çağrısı hedeflenir. Yeni Cron, KV veya build gerekmez. Cache API veri merkezi başına çalışır. Tek sıcak veri merkezi ve pencere başına tek yenileme varsayımıyla 2.880 yenileme ve 8.640 kaynak isteği/ay. Gerçek trafik ve eşzamanlı cache kaçırmaları bu hesabı değiştirir. Worker isteği yaklaşık aylık Radar ziyaretleri kadar, örneğin 300 ziyaret/gün için 9.000/ay. Ölçülmüş yerel durum çıktısı 13 KB, freshness ve fallback cache kopyaları veri merkezi başına yaklaşık 26 KB. Doğrudan tarayıcı fetch seçeneği CSP istisnası, sağlayıcıya ziyaretçi isteği ve merkezi fallback gerektirdiği için tercih edilmedi. [Google Cloud JSON sözleşmesi](https://docs.cloud.google.com/service-health/docs/service-health-fallback) · [Workers Free limitleri](https://developers.cloudflare.com/workers/platform/limits/)
- **Güvenlik**. Ayrı GitHub Actions işi, 6 saatte bir NVD, CISA, Ubuntu ve Red Hat. MSRC ve EPSS günde bir, EPSS için FIRST'ün günlük ücretsiz CSV'si taranıp yalnız izlenen CVE'lerle eşleştirilir. Kontroller edisyon saatlerinden ayrılır. NVD paylaşılan erişim için sayfalar arası 6,5 sn bekler. Öngörülen aylık istekler NVD 120–240 ve ek zenginleştirme 30, KEV 120, Ubuntu 120, Red Hat 240, MSRC en çok 90, EPSS 30. Toplam 750–870 ilk deneme, kaynak başına en fazla bir tekrar ile 1.740 üst sınır. CISA yayın sıklığı ve üretici indeksleri sabit gecikme garantisi vermiyor. [NVD API](https://nvd.nist.gov/developers/start-here) · [FIRST EPSS günlük verisi](https://www.first.org/epss/data) · [CISA kataloğu](https://www.cisa.gov/known-exploited-vulnerabilities-catalog)
- **Yayın ve saklama**. 120 iş/ay, tahmini 1–3 dk/iş ile 120–360 runner dk, önerilen 5 dk/iş üst sınırı 600 dk. Public standart GitHub runner ücretsiz. Checkpoint ve kaynak denemeleri build tetiklemeyen çalışma durumunda saklanır. Kalıcı veri için anahtara göre semantik fark alınır. Timestamp değişimi tek başına yayın üretmez. Tam KEV doğrulaması, son geçerli snapshot, eşzamanlı yayın koruması ve statik dosya bütçesi yayın kapısıdır. En çok 120 ek build/deploy, yaklaşık 1 dk/build ile en çok 120 dk/ay. Cloudflare Free 3.000 build dk/ay ve hesapta tek eşzamanlı build. Mevcut editoryal öngörüyle birleşik üst adet 240 build ve bu süre varsayımıyla 240 dk. Aylık hesap geneli ve LoopWords tüketimi doğrulanmadı. Ek Cloudflare Cron sıfır, mevcut editoryal iki kayıt ve en çok 240 çağrı/ay korunur. Güvenlik ve duyuru snapshot'ları mevcut durumda yaklaşık 2,64 MB, ölçülen NVD staging dosyası 2,41 MB. Ham sağlayıcı yanıtları sürüme alınmaz. [GitHub Actions ücretlendirmesi](https://docs.github.com/en/billing/concepts/product-billing/github-actions) · [Workers Builds limitleri](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)

### Aktivasyon sırası

1. 03.9C gerçek editoryal ana ve kurtarma sonucu ayrı doğrulanır. 05.3A yayını için ayrı sahip onayı alınır.
2. Güncel master üzerinden yalnız ilgili değişikliklerle PR açılır. Mevcut portal Worker cache sınırları, ilk cache kaçırma, kaynak hatası ve statik fallback önizlemede doğrulanır. Güvenlik işi önce salt okunur ve zamanlamasız çalıştırılır. Günlük EPSS CSV kapsamı ve kaynağa göre snapshot bütünlüğü kanıtlanır.
3. Başarılı preview sonrasında önce yerel düzeltmeler yayımlanır. Daha sonra bağımsız güvenlik işi ve zamanlayıcısı yalnız mevcut korumalarla ve hesap bütçesi teyidiyle açılır. Güncel master'a karşı değişiklik yeniden doğrulanır. İçerik değişikliği yoksa commit ve deploy atlanır. Schedule güvenilirliği ve Worker CPU/istek tüketimi gerçek koşuda ölçülür. Hata halinde güvenlik işi kapatılır, portal son geçerli snapshot ile hizmet verir.

## Faz 05.3B · Çalışan veri yenileme uygulaması

- Portal Worker yalnız sabit `/api/system-status` yolunu çalıştırır. Üç HTTPS kaynağı, her kaynakta tek 5 sn isteği, yönlendirme takibi yok. Aynı isolate eşzamanlı yenilemeleri paylaşır. Cache API'de yedi günlük önceki sonucu tutar, canlı kabul penceresi 15 dakikadır. Cache veri merkezi bazındadır ve erken boşaltılabilir. Cache ve isolate sonucu yoksa build'deki statik snapshot fallback olur. Hatalı sağlayıcı için son başarı zamanı ve son deneme ayrı kalır. [Cloudflare Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/)
- `tools/refresh-security.mjs` adayları yalnız `.wrangler/` altına yazar. NVD için 5 dk örtüşme, iki sayfa, başarısızsa önceki watermark, uzun boşlukta 12 saat ve yoğun pencerede 3 saatlik ikinci deneme. CISA tam katalog 6 saatte bir. Eksik NVD kaydına günde en çok bir 60 kimliklik batch, CISA ve şartlı CPE atfı korunur. Resmî üretici duyurusu yalnız açık etkilenme ve kesin CVE ilişkisi varsa üretici/ürün kanıtı sağlar. Ubuntu ve Red Hat 6 saatte bir, MSRC günlük. Geçerli eski duyurular, zengin kapsam ve ayrı erken yayın korunur.
- FIRST günlük dosyası resmî bağlantıdan, tarih/sütun ve genişletilmiş boyut doğrulamasıyla alınır. 12 MB sıkıştırılmış, 32 MB açılmış ve bir milyon satır sınırı vardır. Eşleşmeyen global satırlar çıktıdan çıkar. Sürümlenen aday sadece CVE bazlı olasılık/yüzdelik ve skor tarihini taşır. EPSS kaçırılırsa son geçerli skor saklanır. [FIRST günlük CSV](https://www.first.org/epss/data)
- `security-refresh.yml` iç repo PR'ı veya manuel pilotta yalnız okuma izniyle aday oluşturur. Gelecekte yalnız onaylı master schedule yayını yazma izni alır. Değişmeyen kayıtlar yeni commit oluşturmaz. Cache checkpoint sürümlenen snapshot'a bağlıdır. Cache kaybolursa son commit watermark'ından yeniden oynatılır. Publish en yeni master üzerinde kaynak snapshot blob'larını karşılaştırır, yalnız iki snapshot dosyasını işler ve normal push kullanır. Araya editoryal commit girerse güncel master ile bir kez yeniden dener. Güvenlik snapshot'ı değiştiyse aday durdurulur.

### Ölçüm ve 30 günlük bütçe

Yerel ölçümde iki sınırlı güvenlik pilotuyla 17 JSON kaynak denemesi ve tek FIRST indirmesi vardı. Canlı durum testinde üç sağlayıcı isteği. Runner, canlı Worker kullanım ücreti ve Cloudflare build/deploy sıfır. FIRST gzip 2.945.326 bayt, açılmış 12.813.291 bayt, aday güvenlik ve duyuru snapshot'ları toplam yaklaşık 4 MB. Mevcut 2,64 MB'tan artış yaklaşık 1,36 MB. Son adayda 2.830 önceki CVE korundu, 638 yeni CVE eklendi, 112 eski kayıtta EPSS dışı veri değişti, 3.468 kayıt 7 Aralık EPSS değeri aldı. Eski 809 eksik atıfta düzelme görülmedi. Yeni kayıtlar ve taban genişlemesiyle genel eksik 1.633. Artımlı watermark 6 Aralık 04:53 UTC, tam güncel yakınsama bekleniyor.

| Bileşen | 30 günlük tahmin ve sınır |
| --- | --- |
| Editorial | Mevcut tahmin 36–190 standart runner dk, kurtarmaya yaklaşık 20 dk. Kuramsal timeout 1.920 dk. En çok 240 mevcut Scheduler çağrısı ve 120 yayın build'i. Kaynak toplama önceki tahmine göre 3.000 ilk istek, tekrarlarla 6.000. Medya/sağlayıcı bütçeleri ayrı kalır. |
| Security | 120 koleksiyon ve en çok 120 yayın işi. Tahmini 120–480 standart runner dk. 9 dk koleksiyon ve 5 dk yayın zaman aşımıyla en çok 1.680 dk. Yaklaşık 750–990 ilk kaynak isteği. Sürekli hata, iki deneme ve her pencerede günlük kaynağın yeniden due olması halinde teorik tavan 2.760 istek. En çok 120 değişiklik build'i. |
| System Status | Yeni Cloudflare Cron, build ve kalıcı DB yok. 300 ziyaret/gün ve tek sayfa isteği örneği 9.000 Worker HTTP isteği/ay. Ek açık sekme kontrolleri buna eklenir. Her yenilemede üç sağlayıcı alt isteği, soğuk önbellekte en çok bir statik fallback isteği daha. 1/5/20 sürekli sıcak veri merkezinde ve her 15 dakikada tek yenileme varsayımıyla sırasıyla 8.640 / 43.200 / 172.800 dış çağrı/ay. Gerçek sayı trafik, cache eviction ve isolate çoğalmasına bağlı. |
| Birleşik | Yaklaşık 156–690 public standart runner dk, zaman aşımı toplam tavanı 3.600 dk. En çok 240 build, 1 dk/build varsayımıyla 240/3.000 build dk. Worker Free 100.000 istek/gün, 10 ms CPU ve 50 alt istek/çalıştırma. Edinilen aday ~4 MB, iki günlük sekiz artifact varsayımında yaklaşık 32 MB ham saklama. Değişikliksiz checkpoint cache anahtarları ayrı tutulur ve GitHub tahliyesine tabidir. |

7 Aralık salt okunur Cloudflare Workers Analytics sorgusunun son 30 günlük toplamında LoopWords 210 çağrı ve 50 alt istek, editoryal Scheduler 10 çağrı ve 0 sayılan alt istek döndürdü. Bu sorgu statik CDN trafiği, günlük tepe değerleri ve ortak build süresini kapsamaz. Public standart runner ücretsizdir. Private repository compute ve artifact havuzu ayrı değerlendirilir. Üretim onayı öncesi günlük CPU/istek ve paylaşılan build marjı ile GitHub artifact/cache alanı teyit edilmeli. 20.000 dosya sınırına yaklaşılırsa yayın durur, eski kayıtların arşivlenmesi ayrıca planlanır. [Cloudflare Workers Free sınırları](https://developers.cloudflare.com/workers/platform/limits/) · [Cloudflare Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) · [GitHub Actions](https://docs.github.com/en/billing/concepts/product-billing/github-actions)

### Tek kontrollü yayın ve aktivasyon sırası

1. 03.9C'nin gerçek editoryal ana ve kurtarma çalışmasını doğrula. Sahip onayıyla, güncel master üzerinde yalnız 05.3A/B dosyalarını içeren PR aç. Güvenlik verisini birleştirmeden önce pilotta doğrulanmış 2.830+ kimlikten oluşan baseline'ı PR kapsamında gözden geçir. PR salt okunur pilot artifact'ını ve Cloudflare Preview cache davranışını kontrol et.
2. Preview ve gerekli kontroller geçince onaylı PR ile portal Worker ve başlangıç snapshot'ını yayımla. GitHub Actions değişkeni `SECURITY_REFRESH_ACTIVATION=paused` ile başla. Canlı üç kaynak ve statik rotaları doğrula. Hesap genelindeki ücretsiz marjı teyit et.
3. Önceden onaylanan aynı aktivasyon kapsamında `43 2,8,14,20 * * *` GitHub schedule'ını aç ve `SECURITY_REFRESH_ACTIVATION=approved` yap. Dubai 06:43, 12:43, 18:43 ve 00:43. İlk doğal çalışmada publish ve Cloudflare eşleşmesini, boş farkta deploy atlandığını ve güncel editoryal commit'in korunduğunu gözle. Acil durumda değişkeni `paused` yap ve devam eden güvenlik çalışmasını iptal et. Portal son başarılı snapshot ile kalır. Editoryal Scheduler ve LoopWords aynı onay kapsamında değiştirilmez.
