# Proje takibi

## Teknoloji portalı · Faz 1

Durum **HUMAN_APPROVED / COMPLETED**. Graphite & Ice Blue temaları, masaüstü ve mobil görünümler ve iki dilli profesyonel profil kullanıcı tarafından onaylandı. Önceki Chrome ve build doğrulamaları kapanışta geçerli kabul edildi. Yerel kapanış commit'i `redesign/technology-portal-phase-1` dalındadır.

4 Aralık 2026 · Görev 1.1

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

## Açık doğrulamalar

- Netlify panelindeki bağlı GitHub uygulaması, üretim commit'i, yayın kökü, plan, Pretty URLs seçeneği ve varsa panel kuralları sahibin doğrulamasını bekliyor.
- Tüm canlı makale takma adları, www davranışı, DNS sağlayıcısı, DNSSEC, e-posta kayıtları ve Cloudflare TLS/rollback staging geçiş kapısında doğrulanacak.
