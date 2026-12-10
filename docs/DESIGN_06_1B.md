# 06.1B yerel görsel inceleme

Referans dosyaları içeriklerine göre eşleştirildi. `Gundem.png` ana sayfa, `genel bakis.png` Cyber Intelligence, `operasyon merkezi.png` Radar ve `anasayfa.png` Mazda makalesi. Görseller uygulama girdisi olarak incelendi. Tasarım karşılaştırmaları yerel inceleme klasöründe tutulur.

- Ana sayfa tam genişliğe yayılan yerel 3B işlemci render’ı, güvenlik snapshot ölçüleri, geniş haber manşeti, dar haber kartları ve bölüm kısayolları kullanır. Ana görsel WebP poster ve sonlu CSS hareketinden oluşur.
- Cyber Intelligence sol navigasyon, temsili ağ küresi, snapshot göstergeleri, gün ve seri seçimi, ciddiyet dağılımı, CVSS/EPSS yoğunluğu ve doğrulanmış CVE kayıtlarına bağlanan öncelik akışı kullanır.
- Radar sol navigasyon, seçilebilir sağlayıcı düğümleri, kaynak sağlığı, zaman damgalı olay akışı ve mevcut yayın bölümleri kullanır. Düğüm konumları temsili. Önizleme mevcut yayımlanmış snapshot’ı açıkça belirtir. Uptime, gecikme ve istek hacmi mevcut veri kapsamının dışında.
- Makale tam genişlik kapak, orijinal haber başlığı ve kaynak bilgisi, üç sütunlu okuma düzeni, içerik bağlantıları, yazı boyutu, ilerleme, paylaşım ve ilgili haberler sunar. Mazda fotoğrafı 2023 konsept aracını gösterir ve temsili olarak etiketlidir. Haber içeriği, onaylı başlık ve gövde korunur. [TTTNIS, Wikimedia Commons, CC0 1.0](https://commons.wikimedia.org/wiki/File:Mazda_Iconic_SP.jpg)

Masaüstü referanslarındaki sahne düzeni ve içerik ağırlıkları responsive arayüze aktarıldı. Gerçek zamanlı saldırı haritası, grafik simülasyonu, izlenme ve yorum sayısı, ses kaydı ve uydurma kişi fotoğrafları kullanılmadı. İleri görsel iş olarak daha gerçekçi teknik sanat için daha yüksek ayrıntılı yerel render ve yalnız lisansı doğrulanmış haber görselleri kullanılabilir.

Karşılaştırmada geniş kapakların oluşturduğu taşma giderildi, eksik haber görseli özgün denetim illüstrasyonuyla tamamlandı ve Radar’daki grafik gerçek kaynak durumlarından üretildi. İşlemci referanstaki fotogerçekçilik düzeyine ulaşmıyor. Ağ gösterimleri gerçek coğrafi hedefleme ve altyapı bağımlılığı taşımıyor. Makale kapağı referanstaki bileşik görsel yerine gerçek, temsili Mazda fotoğrafı kullanıyor. İleri görsel seçenekler ek fotoğraf ve daha ayrıntılı yerel render ile sınırlı tutulabilir.

Başarılı build 5.031 dosya ve 54.948.156 bayt. Selenium veya ek tarayıcı bağımlılığı olmadan Chrome’da 320, 390, 768 ve 1536 px, iki tema, TR/EN, arama, kategori, KEV günü, Radar sağlayıcı seçimi ve makale okuma kontrolleri doğrulandı. Sitemap ve CVE veri dosyası 06.1A ile SHA-256 düzeyinde eşleşti. Ana sayfa yerel LCP ölçümü masaüstünde 280 ms, mobil simülasyonda 1.156 ms. Aktarım sırasıyla yaklaşık 291 KB ve 214 KB, CLS 0. Fiziksel cihaz, INP ve sahadan ölçüm açık.
