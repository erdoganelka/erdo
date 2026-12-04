# Proje takibi

## Teknoloji portalı · Faz 1

Durum **HUMAN_APPROVED / COMPLETED**. Graphite & Ice Blue temaları, masaüstü ve mobil görünümler ve iki dilli profesyonel profil kullanıcı tarafından onaylandı. Önceki Chrome ve build doğrulamaları kapanışta geçerli kabul edildi. Yerel kapanış commit'i `redesign/technology-portal-phase-1` dalındadır.

## Teknoloji portalı · Faz 2

Durum **VISUAL_ACCEPTED**. Faz 1 kapanış commit'i `769ac31`. Dokuz resmî kaynaktan ilk çalıştırmada 27 başlık toplandı. Yapay zekâ 3, siber güvenlik 9, cloud ve altyapı 9, açık kaynak 3, teknik rehberler 3. Ham kayıtlar ve ilk önizleme Faz 02 çalışmasının parçasıdır.

Faz 2 eki. Yatay manşetler, doğrulama kurallı Son Dakika şeridi, tarih ve önem sıralaması ve iki dilli LoopWords duyurusu yerel önizlemede. Üç resmi durum kaynağından manuel anlık veri alındı. Teknoloji Radarı entegrasyonları ve Azure, AWS, Teams/Microsoft 365 için kalan kapsam [otomasyon planında](PORTAL_AUTOMATION.md). Kontrol periyodu ve otomatik yayın etkin değil.

## Faz 02.1 · Üretime hazırlık

**RELEASE_READY_LOCAL**. Çevrimdışı üretim build'i beş kaynak incelemeli haber ile LoopWords duyurusunu iki dilde içerir. Diğer 22 haber editoryal inceleme bekler. Kaynak ve tarih alanları, iki dilli özetler, duraklatılabilir manşetler ve zaman damgalı resmî durum kayıtları [yerel önizlemede](http://localhost:5103/) bulunur. Groq çalıştırılmadı. Tam bir Groq denemesi için Free kuruluş/model kotası onayı, o kuruluşa ait `GROQ_API_KEY` ve kaynak notu gerekir.

**Üretim altyapısı** Cloudflare Workers Builds. Canlı ana sayfa HTTP 200 ve `Server: cloudflare` ile yanıt verdi. LoopWords adresi HTTP 200. GitHub `master` ucu `4ea8bf9`, yerel portal dalı HEAD `769ac31`. Canlı Worker sürüm kimliği veya SHA eşleşmesi panelden doğrulanmadı. Faz 02.1 için canlı dağıtım yapılmadı. Kalan yayın adımları ayrı sahip onayı, PR önizlemesi ve Workers Builds yayınıdır.

**Faz 03** Manuel incelemeli yayın akışı, Free kota doğrulaması, zamanlanmış veri toplama, kaynak eskime/hata takibi, yayın onayı ve rollback denemesi gerektirir. Zamanlanmış workflow etkin değil.

## Faz 02.2 · Üretim yayını

Sahip üretim yayınını onayladı. Yayın öncesi uzak `master` SHA'sı `4ea8bf9b7c733b32f59fbbb3933b42bbd69d16fb`. Bu SHA'ya bağlı başarılı Cloudflare build kimliği `96965125-e5fc-4d59-8c0f-ea9e6417073d`. Bunlar önceki sürüm için Git ve build geri dönüş referanslarıdır. Önceki Worker version UUID'si Cloudflare Deployments ekranından doğrulanır. Üretim denetimi, yeni Worker'ın sunduğu build kimliği ve commit değerini GitHub master ile karşılaştırır.

## Tarihsel geçiş kayıtları · Görev 1.1

| Faz | Durum | Sonuç |
| --- | --- | --- |
| Phase 01 - Local source recovery and verification | PASS | master ve 8 commit kurtarıldı. Node önizlemesi çalışıyor. Aşağıdaki mevcut kusurlar kaydedildi. |
| Phase 02 - GitHub and Cloudflare preparation | BLOCKED | Yerel hazırlık hazır. Hesap ayarları ve depo görünürlüğü ayrı yetki bekliyor. |
| Phase 03 - Cloudflare staging deployment | NOT_TESTED | Staging dağıtımı ve sağlayıcı karşılaştırması bekliyor. |
| Phase 04 - DNS backup and production migration | NOT_TESTED | DNS yedeği ve canlı geçiş bekliyor. |
| Phase 05 - Production verification | NOT_TESTED | Canlı geçiş sonrası doğrulama bekliyor. |
| Phase 06 - Future application integration | NOT_TESTED | LoopWords entegrasyonu ayrı görev. |

## Doğrulananlar

- **PASS** — origin https://github.com/erdoganelka/erdo.git, varsayılan dal master, takip dalı origin/master. HEAD 8cdabc47ac9d23f8a3e91e03ec4d695fd6860ed5. Kurtarma sonrası çalışma ağacı temizdi. Sonrasında yalnızca yerel hazırlık dosyaları eklendi.
- **PASS** — Node v26.14.0, localhost:5100 (IPv6 loopback), 13 sayfa, ortak CSS, yerel profil görselleri ve 14 iç bağlantı.
- **PASS** — Ana sayfa, Hakkımda ve blog dizininde EN/TR metin değişimi.
- **FAIL** — On makalede EN/TR düğmeleri yalnızca etkin düğmeyi değiştiriyor. Ana sayfada ilk dil geçişi iç içe başlık alt metnini kaldırıyor. Konsolda /favicon.ico için 404 görüldü. Kaynak korundu.
- **PASS** — 8 commit, 47 tarihsel dosya sürümü ve eski ZIP içindeki 10 öğe üzerinde odaklı kimlik bilgisi taraması. İncelenen kalıplarda eşleşme çıkmadı.
- **PASS** — Canlı ana sayfa Netlify yanıtı verdi. /blog, /blog/ adresine 301 döndü. /, /index.html, /about, /about.html, /blog/, /blog/index.html, /blog/zero-trust ve /blog/zero-trust.html 200 döndü. Deneme amaçlı bilinmeyen adres 404 döndü.

- **PASS** — Wrangler 4.171.0 yerel emülatörü 16 yönlendirme kuralını kabul etti. 28 URL gövdesi Node önizlemesiyle aynıydı. /blog 301 (sorgu dizesi dahil) ve dört 404 kontrolü geçti.

## Geçiş planında kaydedilen tarihsel doğrulamalar

- Netlify panelindeki bağlı GitHub uygulaması, üretim commit'i, yayın kökü, plan, Pretty URLs seçeneği ve varsa panel kuralları sahibin doğrulamasını bekliyor.
- Tüm canlı makale takma adları, www davranışı, DNS sağlayıcısı, DNSSEC, e-posta kayıtları ve Cloudflare TLS/rollback staging geçiş kapısında doğrulanacak.
