# Geçiş planı

## Phase 01 - Local source recovery and verification

Yerel önizleme ve Git durumu PROJECT_TRACKER.md dosyasında. Canlı 200, 301 ve 404 örneklerini staging karşılaştırmasının asgari girdisi olarak kullan.

## Phase 02 - GitHub and Cloudflare preparation

GitHub deposu erdoganelka/erdo, ?retim dal? master. Depo Public. Cloudflare GitHub App kurulumu yaln?zca bu depo i?in tamamland?. ?lk ba?ar?l? Worker da??t?m?ndan sonra sahibin ayr? onay?yla GitHub Settings ? General ? Danger Zone ? Change repository visibility ? Make private. Cloudflare uygulamas?n?n depo eri?imini ve sonraki build'i do?rula.

## Phase 03 - Cloudflare staging deployment

Cloudflare Workers & Pages ? Create application ? Import a repository ekran?nda erdoganelka/erdo deposunu se?. Workers Free kullan.

| Dashboard alan? | De?er |
| --- | --- |
| Project name | erdoganozdemir |
| Build command | `node tools/site.mjs --build` |
| Deploy command | `npx --yes wrangler@4.171.0 deploy` |
| Preview command | `npx --yes wrangler@4.171.0 preview` |
| Root directory | Depo k?k? (alan? bo? b?rak) |
| Production branch | master |
| Preview builds | Enabled |

Deploy'a t?kla. Preview alanlar? ilk ekranda g?r?nm?yorsa da??t?m sonras? Settings ? Build ? Branch control b?l?m?nden Preview Builds'i etkinle?tir ve Preview command de?erini kaydet. Deployments'ta do?ru Git SHA'y? ve ba?ar?l? da??t?m? do?rula. Cloudflare'?n verdi?i HTTPS workers.dev adresinde ana sayfay?, /about.html, /blog y?nlendirmesini ve bir makaleyi a?. /docs/PROJECT_TRACKER.md i?in 404 bekle. wrangler.jsonc i?inde ?zel alan ad? tan?m? yok. [Workers Builds ayarlar?](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) ? [Preview builds](https://developers.cloudflare.com/workers/ci-cd/builds/build-branches/)

## Phase 04 - DNS backup and production migration

Natro ve DNS de?i?iklikleri sonraki yetkili g?revde yap?l?r. K?sa site kesintisi kabul ediliyor.

1. Netlify DNS kay?tlar?n? ve Natro'daki mevcut NS/DS de?erlerini kaydet. E-posta, do?rulama ve di?er hizmet kay?tlar?n? Cloudflare Free zone'a ta??.
2. DNSSEC kullan?l?yorsa Cloudflare tam kurulum ad?mlar?na g?re eski DS kayd?n? ele al. Natro'da Cloudflare'?n atad??? nameserver ?iftini gir.
3. Zone Active oldu?unda Worker ? Settings ? Domains & Routes ? Add ? Custom Domain ?zerinden erdoganozdemir.com'u ba?la. www davran???n? da do?rula. [Cloudflare DNS](https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/) ? [Workers Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

## Phase 05 - Production verification

Apex ve www HTTPS, ana sayfa, Hakk?mda, blog, y?nlendirmeler ve e-posta DNS kay?tlar?n? do?rula. Ard?ndan Netlify ??k???n? tamamla. Sonraki de?i?ikliklerde ?zellik dal?nda Preview kullan. master push'lar? Workers Builds ?zerinden otomatik yay?mlan?r.

## Geri d?n??

Kod veya varl?k sorunu i?in Deployments ekran?ndan ?nceki ?al??an s?r?me d?n. Alan ad? sorunu i?in ?zel alan ad? ba??n? kald?r ve sorun ??z?lene kadar do?rulanan workers.dev adresini kullan. Netlify h?l? haz?rsa yedek DNS kay?tlar?yla eski web hedefini geri y?klemek de m?mk?n. Nameserver geri d?n???nde registrar'daki NS/DS ayarlar?n? eski aktif zone ile e?le?tir.

## Phase 06 - Future application integration

LoopWords deposunda bağımsız Free proje ve /loopwords/ base path doğrulaması yap. Kişisel siteden ayrı staging ve dağıtım yürüt. Yetki sonrası Route'u ekle ve /loopwords/, iç sayfa yenilemesi, varlıklar, sorgular ve yalnız /loopwords için 301 davranışını test et. Sorunda sadece LoopWords Route'unu ve ilgili 301 kuralını geri al.