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

## Faz 05.1C · Üretici doğruluğu ve yayın hazırlığı

**HUMAN_APPROVED.** Sahip, Faz 05.1 ve görsel revizyonlarının üretim yayınını onayladı. Yayın öncesi canlı commit `9c3ef2261c78551959a3e5ece055392a80bff40b`, Cloudflare build `526a858a-c7d2-4c09-8429-79e7ffbc945b`.

Geri dönüş gerektiğinde güncel `origin/master` tabanlı ayrı bir dalda güvenlik yayınının merge commit’ini `git revert -m 1 <merge-sha>` ile geri al ve master’a PR aç. Yeni editoryal commit’leri koruyarak gerekli kontrolleri tamamla. Cloudflare otomatik dağıtımı sonrasında canlı SHA, haber rotaları, Tools ve LoopWords doğrulanmalı. Acil Worker geri dönüşü için **Workers & Pages → erdoganozdemir → Deployments** ekranında yukarıdaki commit ve build ile eşleşen sürümü seç. Bu işlem sonraki yayınları da geçici olarak geri alabileceğinden editoryal fark kontrolü gerekli.

Önceki normalizasyon NVD CPE eşleşmelerini tek listeye indiriyor, AND/OR ve negation bilgisini kaybediyor, vulnerable=false platform satırlarını atıyordu. Detay başlığı daha sonra izlenen üreticiler listesindeki ilk eşleşmeyi seçiyordu. Yeni normalizasyon grupları ve bayrakları saklar. Yalnız koşulsuz, pozitif NVD eşleşmeleri doğrudan sayılır. CISA KEV üreticisi varsa önceliklidir. Onunla uyuşmayan NVD CPE kayıtları kaynak grubunda kalır. KEV dışındaki kayıtlarda tek doğrulanabilir doğrudan üretici birincildir. Eski düz liste tek başına üretici veya ürün atfı için yeterli kabul edilmez.

CVE-2026-109618 için bir resmi NVD kaydı alındı. NVD, bağımsız PHP eşleşmelerinin yanında hem bağımsız Palo Alto Networks ve Siemens eşleşmeleri hem de platform şartlı AND grupları içeriyor. CISA KEV, PHP Group / PHP diyor. Birincil üretici ve keşif eşleşmesi PHP. Diğer üreticiler kaynak kapsamı bölümünde korunuyor. Tüm veri yeniden toplanmadı. Daha eski kayıtların ham CPE grupları saklanmadığından ayrıntılı kapsamları resmi NVD kaynağında. [NVD kaydı](https://nvd.nist.gov/vuln/detail/CVE-2026-109618) · [CISA kataloğu](https://www.cisa.gov/known-exploited-vulnerabilities-catalog?field_cve=CVE-2026-109618)

Üretici eşlemesi bulunan benzersiz kayıt sayısı 1.814 kaldı. PHP 5→6, Palo Alto Networks 18→16, Siemens 8→2, Microsoft 393→392. Önceki VMware/Broadcom 33 kaydı VMware 26 ve Broadcom 7 olarak ayrıldı. Genel kapsam 2.623 CVE ve 1.814 KEV. 831 ham NVD kaydı ile UTC yayın penceresindeki 810 kayıt ayrı. Ciddiyeti bilinmeyen kayıt 1.848, EPSS 270 sorguda 90 puan. Eksik puan sıfır değildir. 0,99999 değeri >99,9% olarak biçimlendirilir.

7 odaklı test ve iki temada 320/390/768/1440 px öncelik kartı kontrolü geçti. ProFTPD tek satıra sığıyor. PHP detayı, PHP ve Palo Alto filtreleri, yerel logolar, header doğrulaması, önbellek ve simüle hata, üretim paketi ve 10 makalelik çevrimdışı editoryal build geçti. Paket 2.746 dosya ve 30.176.095 bayt. En büyük dosya 1.930.475 bayt. Ayrı canlı LoopWords HTTP 200 ve kendi CSP başlığıyla, yerel portal Worker 404 ile yanıt verdi. CSP korunuyor. HSTS ortak alan adı onayına, üretim yayını resmi sahip onayı ve PR doğrulamasına bağlı. [Marka manifesti](VENDOR_BRANDS.md)
