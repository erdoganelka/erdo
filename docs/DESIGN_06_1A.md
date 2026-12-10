# 06.1A · Future Tech Experience görsel revizyonu

Önceki 06.1, karşılaştırma için ayrı önizlemede duruyor. Bu revizyon `fffc900` üretim tabanı ve aynı onaylı haberler, güvenlik verisi, rotalar üzerinde çalışıyor. Sahip görsel incelemesi açık.

## Referans ve teknik değerlendirme

Scout Motors, Linear, Dropbox Brand, Awwwards MONUMENT ve CSS Design Awards Brain Canada çekimlerinde sayfanın tamamlanması ve okunabilir içeriğin görünmesi beklendi. İlk ekranın yanında kaydırma sonrası kadrajlar da alındı. Scout’un araç ve çevre ışığına odaklanan sinematik kadrajı, Linear’ın kompakt ürün metrikleri ve Dropbox’ın girdiler arasındaki sert ölçek geçişleri incelendi. The Verge için önceki okunabilir editoryal kadraj ve erişilebilir sayfa yapısı kullanıldı. Cloudflare Radar’ın tarayıcı erişimi koruma ekranında durdu. Oryzo ve tekrar denenen The Verge oturumlarında tam render doğrulanamadı. Engeller aşılmadı. [Scout](https://www.scoutmotors.com/) · [Linear](https://linear.app/) · [The Verge](https://www.theverge.com/) · [Dropbox marka kılavuzu](https://brand.dropbox.com/) · [CSSDA 2025 ödülü](https://cssdesignawards.com/blog/2025-website-of-the-year-winners/430/) · [Brain Canada](https://cssdesignawards.com/sites/brain-canada-buy-a-neuron/50798/)

Canlı WebGL ve Canvas, sürekli GPU/CPU yükü ile ilk ekranın cihaz desteğine bağlanması nedeniyle üretim yüzeyi olarak seçilmedi. Özgün işlemci sahnesi yerel WebGL raymarch ile üretildi. Geometri, yüzey yansıması, gölge, bakış açısı ve ana ışık sahnede hesaplanıyor. Tarayıcıya masaüstünde 2,33 saniyelik tek seferlik sessiz VP9 WebM, 1440 ve 768 px WebP posterleri gönderilir. Mobil, veri tasarrufu ve azaltılmış hareket yalnız poster kullanır. Videonun yüklenmesi başarısız olursa poster görünür kalır. [Yerel render kaynağı](../tools/render-experience-art.html)

## Medya ve yerleşim

İlk ekran, işlemci sahnesinin yanında son dört gerçek haberi gösterir. Mobilde son haberler iki sütunlu kısa bir bölüm oluşturur. Alt seçki, en yeni onaylı haberin tarihine göre yedi günlük pencerede uygun medya arar. Uygun görsel yoksa en yeni onaylı haber metinle sunulur. Elle editör seçimi yapıldığına ilişkin bir etiket kullanılmıyor.

- Ağ anahtarları ve fiber bağlantı, Belçika DNS haberi için özgün 3B illüstrasyon. Haber olayının fotoğrafı olarak sunulmaz.
- Mazda ve OpenAI haberi, dijital araç tasarımını anlatan özgün teknik illüstrasyon kullanıyor. Bir Mazda modeli veya gerçek proje çıktısı gösterdiği iddia edilmiyor.
- Cloudflare kuantum sonrası geçiş haberindeki yerel temsilî veri merkezi fotoğrafı önceki doğrulanmış kaynaktan korunuyor. panumas nikhomkhai / Pexels atfı ve lisans bağlantısı görünür. [Fotoğraf](https://www.pexels.com/photo/data-center-server-racks-with-active-equipment-37730212/) · [Pexels lisansı](https://www.pexels.com/license/)

Önceki Mazda otoparkı ve genel ağ kablosu fotoğrafları 06.1 karşılaştırmasında kaldı. Otomatik fotoğraf seçimi, lisans ve atıf doğrulaması ayrı editoryal iş olarak açık.

## Güvenlik ve Radar

UTC yayın ve KEV grafiğinde seri ve gün seçilir. Seçilen sütun, sayısı, kapsamı ve aynı güne filtrelenmiş explorer bağlantısı birlikte gösterilir. Ciddiyet halkası gerçek snapshot toplamlarını kullanır ve bilinen seviyeleri explorer’a bağlar. CVSS ve EPSS, binlerce üst üste binen nokta yerine sayıları görünür olan 5×5 yoğunluk tablosunda gösterilir. Eksik eşleşmeler ayrı sayılır. Üretici ve ürün sıralaması gerçek snapshot kapsamında kalır. Son kontrol, snapshot, watermark ve bekleyen aralık tek sağlık şeridinde. Ayrıntılar açılabilir.

Radar’da gerçek sağlayıcı durumu, son deneme, son başarılı kontrol ve sağlayıcı seçimi bulunur. Olay zaman çizelgesinde yalnız kayıtlı başlangıç, güncelleme ve çözülme saatleri kronolojik gösterilir. Yerel önizleme mevcut yayımlanmış snapshot’ı açıkça işaretler. Üretim endpoint’i ve mevcut kontrol aralığı korunur.

## Doğrulama

Headless Chrome’da 1440, 390 ve 320 px görünüm, açık/koyu tema, TR/EN, arama, kategori filtresi, mobil menü, 30 günlük KEV seçimi, gün seçimi, ciddiyet filtresiyle explorer açılışı, Radar sağlayıcı filtresi ve makale görselleri doğrulandı. Masaüstü videosu başladı ve sona erdi. Mobil ve azaltılmış hareket testinde WebM kaynağı atanmadı. Ciddiyet tablosu mevcut 4.606 kayda toplandı. Üretim build’i 5.027 dosya ve 54.781.887 bayt. Sitemap ve güvenlik veri dosyasının SHA-256 değerleri 06.1 ile aynı.

Tekil cold-cache yerel masaüstü ölçümü LCP 304 ms, CLS yaklaşık 0, 313 KB aktarım. Mobil simülasyonu 4× CPU yavaşlatma, 120 ms gecikme ve 1,56 Mbps indirme ile LCP 1.028 ms, CLS 0, 161 KB aktarım. Kurgu demosu 107 gerçek tarayıcı karesinden kaydedildi. Gerçek kullanıcı Core Web Vitals, INP ve fiziksel cihaz testi açık.
