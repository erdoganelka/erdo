# Proje kuralları

- Çalışma alanı E:\ErdoganOzdemir. LoopWords ve Claude Code ayrı yönetilir.
- Ek işletim maliyeti sıfır. Free planlar, kart ve fatura aktivasyonu olmadan kullanılır. Ücretli yedek servis, API, VPS veya sürekli açık PC kullanılmaz.
- GitHub origin, master ve geçmiş korunur. Mevcut tasarım, içerik, URL, yönlendirme ve SEO davranışı korunur.
- Görev 1.1 yalnızca yerel hazırlık. Commit, push, görünürlük değişikliği, DNS/nameserver değişikliği, dağıtım, Netlify bağlantısını kaldırma ve dağıtım silme için sonraki görevde açık yetki gerekir.
- Gizli değerler terminal çıktısına veya sohbete yazılmaz. GitHub uygulamalarına yalnızca ilgili depo için izin verilir.
- Yerel önizleme için depo kökünden `node tools/site.mjs` çalıştırılır. Cloudflare varlık paketi `node tools/site.mjs --build` ile hazırlanır. Windows'ta Node PATH üzerinde değilse `C:/Program Files/nodejs/node.exe` kullanılır.