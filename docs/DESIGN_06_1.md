# 06.1 · Future Tech Experience 2027

## Referans incelemesi

- Scout Motors’un canlı ilk ekranındaki otomotiv filmi ve sade navigasyon incelendi. Portalın açılışında sinematik ölçek, koyu zemin ve kısa hareket uygulanıyor. Haber bağlantıları açılış anından itibaren kullanılabilir. [Scout Motors](https://www.scoutmotors.com/)
- Lando Norris’in başlatma ekranı ve WebGL odaklı yaklaşımı incelendi. Yükleme ekranı, kaydırmayı ele geçiren geçişler ve sürekli render döngüsü portal için seçilmedi. [Lando Norris](https://landonorris.com/) · [2025 tasarım ödülü kaydı](https://www.globalwebdesignawards.com/sites/lando-norris)
- The Verge’in gerçek fotoğrafı birincil odak yapan geniş sütunu ile bağımsız son haberler sütunu incelendi. Ana sayfa, büyük dosya haberi, iki fotoğraflı ikincil haber ve daha sıkı son haberler akışı kullanıyor. [The Verge](https://www.theverge.com/)
- Linear’ın tipografi hiyerarşisi, sade navigasyonu ve ürün yüzeyi incelendi. Güvenlik panelinde başlık, veri özeti, sağlık durumu ve analiz ayrı ağırlıklarda yerleştirildi. [Linear](https://linear.app/)
- Cloudflare Radar için veri aralıkları, kaynak bağlamı ve seri seçimi incelendi. Doğrudan tarayıcı çekimi koruma ekranında kaldığı için veri yapısı erişilebilir sayfa içeriğinden değerlendirildi. [Cloudflare Radar](https://radar.cloudflare.com/)
- Awwwards ve CSS Design Awards’ın gerçek ilk ekranları incelendi. 2026 Brain Canada örneğinde ödül sayfasının gerçek mobil görseli ve WebGL sunumu değerlendirildi. Haber portalında cihaz ve yükleme maliyeti açısından tarayıcıda yerel SVG ile kısa bir açılış tercih edildi. [Awwwards](https://www.awwwards.com/) · [CSS Design Awards](https://www.cssdesignawards.com/) · [Brain Canada](https://cssdesignawards.com/sites/brain-canada-buy-a-neuron/50798/)

## Prototip

Ana sayfada soyut yörünge grafiği, asimetrik editoryal kompozisyon, kompakt haber akışı, kategori filtresi, teknoloji videoları ve mevcut proje duyurusu bulunur. Yörünge özgün SVG ve CSS kullanır. Dünya üzerindeki olayları göstermeyen soyut bir görseldir. 2,4 saniyelik tek geçiş sonunda durur, azaltılmış hareket tercihinde statik kalır. Carousel işlevi ve kontrolleri kaldırıldı.

Güvenlik özetinde tarih aralığı, gerçek sayı, kısmi kapsam ve kapsama dışı günler ayrı görünür. CVE 7 gün, KEV 7 gün ve KEV 30 gün yerel veri üzerinden değiştirilebilir. Günlük değerler ve kaynak zamanları klavyeyle açılabilir. Radar mevcut durum kaynağını ve yenileme mekanizmasını kullanır. Yerel önizlemede en son yayımlanmış snapshot sunulur. Zamanlar ve olay geçmişi bu snapshot’a aittir.

## Görsel kaynakları

| Haber | Yerel görsel | Lisans ve kaynak |
| --- | --- | --- |
| Cloudflare kuantum sonrası hedefi | Mevcut onaylı veri merkezi fotoğrafı | panumas nikhomkhai, [Pexels fotoğrafı](https://www.pexels.com/photo/data-center-server-racks-with-active-equipment-37730212/), [Pexels License](https://www.pexels.com/license/) |
| Mazda ve OpenAI | Fotoğraftaki Mazda CX-60, yerel 480 ve 960 px JPEG | Calreyn88, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:2023_Mazda_CX-60_Takumi_D_MHEV_Auto.jpg), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Belçika ve 1.1.1.1 | Ağ anahtarı ve kablo fotoğrafı, yerel 480 ve 960 px JPEG | ProjectManhattan, [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Network_cables_and_switch.jpg), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |

Fotoğraflar temsili olarak işaretlendi. Commons fotoğrafları yeniden boyutlandırıldı ve sayfada kompozisyona göre kırpılıyor. Fotoğraf kaynağı ve lisans bağlantısı arayüzde gösteriliyor. Onaylı fotoğrafı olmayan akış satırlarında metin kullanılıyor. Mevcut haber kataloğu ve otomatik medya sağlayıcıları korunuyor.

## Yerel doğrulama

Chrome, 1440 px masaüstü ve 390 px mobil. Kategori filtresi, arama, mobil menü, azaltılmış hareket, TR/EN, açık/koyu tema, KEV 30 gün seçimi, üç Radar sağlayıcısı ve haber kapakları doğrulandı. Üretim build’inde sitemap ve güvenlik veri dosyasının SHA-256 değeri 05.3F ile aynı. Haber, güvenlik snapshot, Scheduler ve workflow kaynak dosyalarında fark yok.

Ana sayfa için tekil cold-cache laboratuvar ölçümleri alındı. Yerel masaüstü LCP 92 ms, CLS 0,03 ve yaklaşık 453 KB aktarım. Simüle mobilde 4× CPU yavaşlatma, 120 ms gecikme, yaklaşık 1,56 Mbps indirme ile LCP 916 ms, CLS 0 ve yaklaşık 232 KB aktarım ölçüldü. Bu sonuçlar localhost’a aittir. INP, fiziksel cihaz ve gerçek kullanıcı Core Web Vitals ölçümü açık.
