export const watchlistRoute='/security/watchlist/';
export const watchlistTitle=['Takip Listem','My Watchlist'];

export function renderWatchlist(page,nav,bi,{securityUpdated,advisoryUpdated}){
  const stamp=value=>value&&/^\d{4}-\d{2}-\d{2}T[0-9:.]+Z$/.test(value)?value.slice(0,16).replace('T',' ')+' UTC':bi('Bilinmiyor','Unknown');
  const picker=(key,tr,en)=>'<div class="watch-combo"><label id="watch-'+key+'-label" for="watch-'+key+'">'+bi(tr,en)+'</label><input id="watch-'+key+'" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="watch-'+key+'-options" aria-describedby="watch-picker-note" autocomplete="off" maxlength="260" spellcheck="false" disabled><ul id="watch-'+key+'-options" role="listbox" aria-labelledby="watch-'+key+'-label" hidden></ul></div>';
  const body='<div class="intel watch" data-watchlist>'+nav(watchlistRoute)+
    '<header class="intel-heading watch-heading"><h1>'+bi(...watchlistTitle)+'</h1><p>'+bi('Altyapınızdaki ürünlere ait güvenlik kayıtları ve kişisel yama işaretleri.', 'Security records for the products you use and your personal patch decisions.')+'</p>'+
    '<p class="intel-muted">'+bi('Takip listesi bu tarayıcıda saklanır. Cihazlar arasında otomatik eşitlenmez.', 'Your watchlist is stored in this browser. It does not sync across devices.')+'</p></header>'+
    '<p class="watch-source intel-muted">CVE / KEV / EPSS · '+stamp(securityUpdated)+' <span aria-hidden="true">|</span> '+bi('En eski duyuru snapshot’ı','Oldest advisory snapshot')+' · '+stamp(advisoryUpdated)+'</p>'+
    '<p class="intel-muted">'+bi('Sonuçlar mevcut yerel veriyle sınırlıdır. Ürün eşleşmesi sürüm doğrulaması sağlamaz. Yama kanıtı kurulum durumu değildir.', 'Results are limited to the current snapshots. A product match does not validate version applicability. Patch evidence does not establish installation.')+'</p>'+
    '<section class="intel-panel watch-selector"><h2>'+bi('Ürün ekle','Add a product')+'</h2><div class="watch-fields">'+
    picker('vendor','Üretici ara veya seç','Search or select a vendor')+picker('product','Ürün ara veya seç','Search or select a product')+
    '<label>'+bi('Yerel sürüm bilgisi (isteğe bağlı)','Local version note (optional)')+'<input id="watch-version" type="text" maxlength="80" autocomplete="off" spellcheck="false"></label>'+
    '<button id="watch-add" type="button" disabled>'+bi('Ürünü ekle','Add product')+'</button></div>'+
    '<div id="watch-editor" class="watch-actions" hidden><span>'+bi('Yukarıdan ürünü veya yerel sürüm notunu değiştirin.','Change the product or local version note above.')+'</span>'+
    '<button id="watch-save" type="button">'+bi('Değişiklikleri kaydet','Save changes')+'</button><button id="watch-cancel" type="button">'+bi('Vazgeç','Cancel')+'</button></div>'+
    '<p id="watch-picker-note" class="intel-muted" aria-live="polite"></p></section>'+
    '<section class="intel-panel watch-inventory"><div class="watch-section-title"><h2>'+bi('Takip edilen ürünler','Tracked products')+'</h2><div class="watch-actions">'+
    '<button id="watch-export" type="button">'+bi('JSON dışa aktar','Export JSON')+'</button>'+
    '<label class="watch-import">'+bi('JSON içe aktar','Import JSON')+'<input id="watch-import" type="file" accept=".json,application/json"></label>'+
    '<button id="watch-clear" type="button">'+bi('Listeyi temizle','Clear watchlist')+'</button></div></div>'+
    '<p id="watch-status" class="intel-muted" role="status" aria-live="polite"></p><div id="watch-products"></div></section>'+
    '<div id="watch-empty" class="intel-panel watch-empty"><h2>'+bi('Henüz takip edilen ürün yok','No products tracked yet')+'</h2><p>'+bi('Bir üretici ve ürün seçtiğinizde eşleşen CVE, KEV ve yama duyuruları burada görünür.', 'Choose a vendor and product to see matching CVEs, KEV entries, and patch advisories here.')+'</p></div>'+
    '<div id="watch-dashboard" hidden><section id="watch-kpis" class="intel-metrics watch-kpis" aria-label="Watchlist metrics"></section><p class="intel-muted">'+bi('Bilinmeyen ciddiyet ve eksik EPSS puanları riskin sıfır olduğunu göstermez.', 'Unknown severity and missing EPSS scores do not indicate zero risk.')+'</p>'+
    '<div class="watch-insights"><section class="intel-panel"><h2>'+bi('İnceleme önceliği','Review priority')+'</h2><p class="intel-muted">'+bi('KEV, kritik ciddiyet veya en az %10 EPSS. Sıralama KEV, ciddiyet ve EPSS’ye göre yapılır.', 'KEV, critical severity, or EPSS of at least 10%. Sorted by KEV, severity and EPSS.')+'</p><ul id="watch-priority"></ul></section>'+
    '<section class="intel-panel"><h2>'+bi('Son ilgili yayınlar','Latest related publications')+'</h2><ul id="watch-recent"></ul></section></div>'+
    '<section class="intel-panel" id="watch-tracking"><h2>'+bi('Kişisel yama takibi','Personal patch tracking')+'</h2><p class="intel-muted">'+bi('İşaretler kişisel notlardır. Cihaz taranmaz ve kurulum doğrulanmaz.', 'These are personal marks. No device scan or installation verification is performed.')+'</p>'+
    '<div class="watch-record-filter" id="watch-record-filter" hidden><span id="watch-record-product"></span><button id="watch-show-all" type="button">'+bi('Tüm ürünleri göster','Show all products')+'</button></div>'+
    '<div class="watch-tracking-controls"><label>'+bi('Kayıtlarda ara','Search records')+'<input id="watch-record-query" type="search" maxlength="120" autocomplete="off" spellcheck="false"></label><label>'+bi('Kişisel durum filtresi','Personal status filter')+'<select id="watch-status-filter"></select></label></div><p id="watch-record-count" class="intel-muted" role="status"></p>'+
    '<div id="watch-records"></div><div class="intel-pagination"><button id="watch-prev" type="button">'+bi('Önceki','Previous')+'</button><span id="watch-page"></span><button id="watch-next" type="button">'+bi('Sonraki','Next')+'</button></div></section></div></div>';
  const assets='<meta http-equiv="Content-Security-Policy" content="script-src \'self\'; connect-src \'self\'; form-action \'none\'">'+
    '<link rel="stylesheet" href="/portal/security.css"><link rel="stylesheet" href="/portal/watchlist.css"><script type="module" src="/portal/watchlist.js"></script>';
  return [watchlistRoute+'index.html',page(watchlistRoute,watchlistTitle,'Tarayıcıda yerel üretici, ürün, CVE ve yama takibi.',body,'',assets)];
}
