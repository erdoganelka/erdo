import { readFileSync } from 'node:fs';
import { advisoryUrl, updateReferences } from './advisory-data.mjs';

export const advisoryRoute='/security/advisories/';
export const patchRoute='/security/patches/';
export const microsoftRoute=patchRoute+'microsoft/';
export const advisoryDetail=record=>advisoryRoute+record.vendor+'-'+record.id.toLowerCase().replaceAll(':','-')+'/';
const severityNames={critical:['Kritik','Critical'],important:['Yüksek / önemli','High / important'],moderate:['Orta','Moderate'],low:['Düşük','Low']};
const patchNames={available:['Yama mevcut','Patch available'],mitigation:['Yalnız azaltım belgelenmiş','Mitigation only documented'],'no-fix':['Yama olmadığı belirtilmiş','No fix explicitly available'],unknown:['Yama durumu bilinmiyor','Patch status unknown']};
const severityStyle={critical:'critical',important:'high',moderate:'medium',low:'low'};
const productCategories=[
  ['Windows Server','Windows Server',/\bwindows server\b/i],
  ['Windows','Windows',/^(?:Microsoft )?Windows(?:\b|$)/i],
  ['Office ve Microsoft 365','Office and Microsoft 365',/\b(?:office|microsoft 365|excel|outlook|word|powerpoint|sharepoint)\b/i],
  ['SQL Server','SQL Server',/\bSQL Server\b/i],
  ['Azure','Azure',/\bAzure\b/i],
  ['Diğer ürünler','Other products',/./]
];

export function loadAdvisories(root){
  return JSON.parse(readFileSync(new URL('content/advisory-snapshot.json',root),'utf8')).sources;
}

export function advisoryViews(sources,securityRecords,{escape,bi,visual,vendorName,nav,page}){
  const cves=new Map(securityRecords.map(record=>[record.id,record]));
  const hasKev=record=>record.cves.some(id=>cves.get(id)?.kev);
  const records=Object.values(sources).flatMap(source=>source.records).filter(record=>/^[a-z0-9_]+$/.test(record.vendor)&&/^[A-Za-z0-9:-]+$/.test(record.id)).sort((a,b)=>b.published.localeCompare(a.published)||a.id.localeCompare(b.id));
  const patches=records.filter(record=>record.status==='available');
  const releases=sources.microsoft?.releases??[];
  const sortedReleases=[...releases].sort((a,b)=>b.published.localeCompare(a.published));
  const unknown=()=>bi('Bilinmiyor','Unknown');
  const date=value=>value?escape(value):unknown();
  const stamp=value=>value?escape(value.slice(0,16).replace('T',' ')+' UTC'):unknown();
  const link=(url,label)=>'<a href="'+escape(url)+'">'+label+'</a>';
  const sourceLink=(url,label)=>advisoryUrl(url)?link(url,label):unknown();
  const detailLink=record=>link(advisoryDetail(record),escape(record.title));
  const cveLinks=ids=>ids.length?'<div class="intel-cve-chips">'+ids.map(id=>link(cves.has(id)?'/security/cve/'+id+'/':'https://www.cve.org/CVERecord?id='+encodeURIComponent(id),escape(id))).join('')+'</div>':unknown();
  const status=item=>'<span class="intel-badge intel-patch-'+(Object.hasOwn(patchNames,item)?item:'unknown')+'">'+bi(...(patchNames[item]??patchNames.unknown))+'</span>';
  const severity=item=>'<span class="intel-badge sev-'+(severityStyle[item]??'unknown')+'">'+(severityNames[item]?bi(...severityNames[item]):unknown())+'</span>';
  const panel=(tr,en,body)=>'<section class="intel-panel"><h2>'+bi(tr,en)+'</h2>'+body+'</section>';
  function officialLinks(values){
    const refs=updateReferences(values);
    return refs.length?'<ul class="intel-update-links">'+refs.map(({url,kb})=>{
      const {hostname,pathname}=new URL(url);
      const filename=pathname.split('/').filter(Boolean).at(-1)?.replace(/[-_]+/g,' ')??hostname;
      const caption=kb?escape(kb):hostname==='learn.microsoft.com'?bi('Microsoft Learn','Microsoft Learn')+' · '+escape(filename):escape(hostname+' · '+filename);
      return '<li>'+sourceLink(url,caption)+' <span aria-hidden="true">↗</span></li>';
    }).join('')+'</ul>':'';
  }
  const vendorMeta=vendor=>{
    const matched=records.filter(r=>r.vendor===vendor);
    if(!sources[vendor])return '';
    return '<p class="intel-muted">'+bi('Yerel duyuru','Local advisories')+' '+matched.length+' · '+bi('Yama mevcut','Patch available')+' '+matched.filter(r=>r.status==='available').length+' · '+(matched[0]?date(matched[0].published):unknown())+'</p>'+
      '<a class="intel-advisory-vendor-link" href="'+advisoryRoute+'?vendor='+vendor+'">'+bi('Üretici duyuruları','Vendor advisories')+' →</a>';
  };
  const compactList=items=>'<ul class="intel-advisory-list">'+items.slice(0,3).map(item=>'<li>'+detailLink(item)+'<small>'+escape(vendorName(item.vendor))+' · '+date(item.published)+'</small></li>').join('')+'</ul>';
  const latest=sortedReleases[0];
  const dashboard='<div class="intel-charts intel-advisory-dashboard">'+
    panel('Son üretici duyuruları','Latest vendor advisories',compactList(records)+link(advisoryRoute,bi('Duyurular','Advisories')+' →'))+
    panel('Son yamalar','Recent patches',compactList(patches)+link(patchRoute,bi('Yama istihbaratı','Patch intelligence')+' →'))+
    panel('Son Microsoft yayını','Latest Microsoft release',(latest?'<p lang="en">'+escape(latest.title)+'</p><p class="intel-muted">'+date(latest.published)+'</p>':'')+link(microsoftRoute,bi('Microsoft yayınları','Microsoft releases')+' →'))+'</div>';
  const freshness='<details class="intel-panel intel-coverage"><summary>'+bi('Kaynak kapsamı ve güncellik','Source coverage and freshness')+'</summary>'+
    Object.entries(sources).map(([key,source])=>'<p><strong>'+escape(vendorName(key))+'</strong> · '+source.records.length+' '+bi('yerel kayıt','local records')+' · '+stamp(source.updated)+' · '+(source.records.length?bi('Kayıt tarihleri','Record dates')+' '+date(source.records.at(-1).published)+' – '+date(source.records[0].published)+' · ':'')+
     (source.lastFailure?bi('Son toplama başarısız; varsa önceki snapshot gösteriliyor.','Latest fetch failed; previous snapshot is shown when available.')+' '+stamp(source.lastFailure):bi('Son toplama başarılı','Last fetch succeeded'))+'</p>').join('')+
    '<p class="intel-muted">'+bi('Bu, sınırlı bir yerel snapshot. Yama bilgisi ürün ve dağıtım kanalı kapsamına bağlıdır.','This is a bounded local snapshot. Patch data depends on product and distribution-channel scope.')+'</p></details>';
  const label=(tr,en,field)=>'<label>'+bi(tr,en)+field+'</label>';
  const option=(value,tr,en)=>'<option value="'+value+'" data-tr="'+escape(tr)+'" data-en="'+escape(en)+'">'+escape(tr)+'</option>';
  function explorer(patch){
    const route=patch?patchRoute:advisoryRoute;
    const title=patch?['Yama İstihbaratı','Patch Intelligence']:['Üretici Güvenlik Duyuruları','Vendor Security Advisories'];
    return [route+'index.html',page(route,title,'Resmi üretici duyuruları ve yama kapsamı.', '<div class="intel">'+nav(route)+
      '<section class="intel-heading intel-brief-heading"><h1>'+bi(...title)+'</h1><p>'+bi('Ürün kapsamını ve kurulum talimatlarını üreticinin resmi duyurusunda doğrulayın.','Verify product applicability and installation instructions in the official vendor advisory.')+'</p></section>'+
      freshness+(patch?'<p class="intel-patch-feature">'+link(microsoftRoute,bi('Microsoft Patch Tuesday yayınları','Microsoft Patch Tuesday releases')+' →')+'</p>':'')+
      '<section class="intel-panel" data-advisory-explorer="'+(patch?'patches':'advisories')+'"><div class="intel-searchbar">'+
      label('Üretici, ürün, duyuru veya CVE','Vendor, product, advisory or CVE','<input type="search" id="advisory-query" maxlength="140" autocomplete="off">')+
      '<button id="advisory-clear" type="button">'+bi('Filtreleri temizle','Clear filters')+'</button></div><details class="intel-advanced"><summary>'+bi('Gelişmiş filtreler','Advanced filters')+'</summary><div class="intel-filters">'+
      label('Üretici','Vendor','<select id="advisory-vendor"><option value="">—</option>'+Object.keys(sources).map(key=>option(key,vendorName(key),vendorName(key))).join('')+'</select>')+
      label('Ciddiyet','Severity','<select id="advisory-severity"><option value="">—</option>'+Object.entries({...severityNames,unknown:['Bilinmiyor','Unknown']}).map(([key,names])=>option(key,...names)).join('')+'</select>')+
      label('Yama durumu','Patch status','<select id="advisory-patch">'+option('','Tüm durumlar','All statuses')+Object.entries(patchNames).map(([key,names])=>option(key,...names)).join('')+'</select>')+
      label('Yayın başlangıcı','Published from','<input type="date" id="advisory-start">')+label('Yayın bitişi','Published through','<input type="date" id="advisory-end">')+
      '<label class="intel-kev-filter"><input type="checkbox" id="advisory-kev">'+bi('Yalnız KEV bağlantılı','KEV-linked only')+'</label>'+
      '</div></details><p id="advisory-result" class="intel-muted" role="status"></p><div id="advisory-rows"></div><div class="intel-pagination"><button id="advisory-prev" type="button">'+bi('Önceki','Previous')+'</button><span id="advisory-page"></span><button id="advisory-next" type="button">'+bi('Sonraki','Next')+'</button></div></section></div>','',styles+'<script type="module" src="/portal/advisories.js"></script>')];
  }
  const styles='<link rel="stylesheet" href="/portal/security.css">';
  const detailRows=records.map(record=>{
    const route=advisoryDetail(record);
    const refs=[...new Set(record.scopes.flatMap(scope=>scope.references))];
    const version=value=>value?'<code>'+escape(value)+'</code>':unknown();
    const scopeRows=record.scopes.map(scope=>'<tr><td data-label="Product / Ürün">'+escape(scope.product)+'</td><td data-label="Scope / Kapsam">'+(scope.context?escape(scope.context):unknown())+'</td><td data-label="Affected / Etkilenen">'+version(scope.affected)+'</td><td data-label="Fixed / Düzeltilen">'+version(scope.fixed)+(scope.mitigation?'<p class="intel-muted">'+bi('Azaltım belgelenmiş','Mitigation documented')+'</p>':'')+'</td></tr>').join('');
    return [route+'index.html',page(route,[record.id,record.id],record.title,'<div class="intel">'+nav(advisoryRoute)+
      '<section class="intel-heading intel-detail-heading intel-brief-heading"><div><p class="intel-kicker">'+escape(record.id)+'</p><h1 lang="en">'+escape(record.title)+'</h1><p class="intel-summary">'+severity(record.severity)+' '+status(record.status)+(hasKev(record)?' <span class="intel-badge sev-critical">KEV</span>':'')+'</p><p class="intel-official-action">'+sourceLink(record.url,bi('Resmi duyuruyu aç','Open official advisory')+' ↗')+'</p></div><div class="intel-identity">'+visual(record.vendor)+escape(vendorName(record.vendor))+'</div></section>'+
      '<div class="intel-detail-grid">'+panel('Duyuru bilgisi','Advisory record','<p>'+escape(record.source)+'</p><p>'+bi('Yayın tarihi','Published')+' · '+date(record.published)+'</p><p>'+bi('Son değişiklik','Modified')+' · '+date(record.modified)+'</p><p>'+bi('Toplandı','Collected')+' · '+stamp(record.collectedAt)+'</p>')+
      panel('İlgili CVE kayıtları','Related CVEs',cveLinks(record.cves)+'<p class="intel-muted">'+bi('KEV işareti yerel CISA verisine dayanır. Yerel kaydı olmayan kimlikler CVE.org’a gider.','KEV uses the local CISA snapshot. IDs without a local record link to CVE.org.')+'</p>')+
      panel('Ürün ve sürüm kapsamı','Product and version scope',scopeRows?'<p class="intel-muted">'+bi('Satırlar kaynakta belirtilen ürün, paket ve kanal kapsamına bağlıdır. Bir satırın düzeltmesi diğer ürünlere uygulanmaz.','Rows apply within the stated product, package and channel scope. A fix in one row does not apply to other products.')+'</p>'+
      (record.scopeTotal>record.scopes.length?'<p class="intel-notice">'+record.scopes.length+'/'+record.scopeTotal+' · '+bi('Tam liste için resmi duyuruya bakın.','See the official advisory for the full list.')+'</p>':'')+
      '<table class="intel-table intel-scope-table"><thead><tr><th>'+bi('Ürün','Product')+'</th><th>'+bi('Kapsam','Scope')+'</th><th>'+bi('Etkilenen','Affected')+'</th><th>'+bi('Düzeltilen','Fixed')+'</th></tr></thead><tbody>'+scopeRows+'</tbody></table>':'<p>'+unknown()+'</p>')+
      panel('Resmi güncelleme ve azaltım bilgisi','Official update and mitigation information',((record.description||record.instructions)?'<p class="intel-muted">'+bi('Kaynak dili İngilizce','Source language: English')+'</p>':'')+(record.description?'<p lang="en">'+escape(record.description)+'</p>':'')+(record.instructions?'<p lang="en">'+escape(record.instructions)+'</p>':'')+
      (!record.instructions?'<p>'+bi('Ürüne özgü güncelleme veya azaltım adımları için resmi kaynağa bakın.','See the official source for product-specific update or mitigation steps.')+'</p>':'')+
      officialLinks(refs.filter(url=>url!==record.url)))+'</div></div>','',styles)];
  });
  function renderRelease(release){
    const groups=productCategories.map(()=>[]);
    for(const product of release.products)groups[productCategories.findIndex(([, ,pattern])=>pattern.test(product))].push(product);
    const metrics=[['Belgedeki CVE','CVEs in document',release.cves.length,''],['Kritik','Critical',release.critical,'sev-critical'],['Yüksek / önemli','High / important',release.high,'sev-high'],['KEV','KEV',release.cves.filter(id=>cves.get(id)?.kev).length,''],['Ürün adı','Product names',release.products.length,'']];
    const distribution=Object.entries(release.distribution??{});
    return '<section class="intel-panel intel-release '+(release.monthly?'intel-release-monthly':'intel-release-early')+'"><header><div><p class="intel-kicker">'+
      (release.monthly?bi('Aylık güvenlik yayını','Monthly security release'):bi('Erken güvenlik yayını','Early security release'))+'</p><h2 lang="en">'+escape(release.title)+'</h2></div><time datetime="'+date(release.published)+'">'+date(release.published)+'</time></header>'+
      '<dl class="intel-release-kpis">'+metrics.map(([tr,en,value,style])=>'<div class="'+style+'"><dt>'+bi(tr,en)+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'+
      '<div class="intel-release-body"><section><h3>'+bi('Ciddiyet dağılımı','Severity distribution')+'</h3>'+ (distribution.length?'<ul class="intel-bars">'+distribution.map(([key,value])=>'<li class="sev-'+(severityStyle[key]??'unknown')+'"><span>'+(severityNames[key]?bi(...severityNames[key]):unknown())+'</span><meter class="severity" min="0" max="'+release.cves.length+'" value="'+value+'" aria-hidden="true"></meter><strong>'+value+'</strong></li>').join('')+'</ul>':'<p>'+unknown()+'</p>')+
      '<p class="intel-muted">'+bi('Her CVE bir kez, belgedeki en yüksek ciddiyetle sayılır.','Each CVE is counted once at its highest severity in the document.')+'</p></section>'+
      '<section><h3>'+bi('Belge kapsamı','Document coverage')+'</h3><p>'+release.publishedAdvisories+' '+bi('yerel duyuru sayfası','local advisory pages')+' · '+release.cves.length+' '+bi('benzersiz CVE belgenin tamamında','unique CVEs in the full document')+'.</p>'+
      '<p class="intel-muted">'+(release.datedCves!=null?release.datedCves+'/'+release.cves.length+' '+bi('kayıtta kaynak CVE yayın tarihi var.','records have a source CVE release date.')+' ':'')+bi('Bu belge toplamı, o ay ilk yayımlanan CVE sayısını vermez.','The document total does not measure CVEs first published that month.')+'</p>'+
      (release.affectedProductIds!=null?'<p class="intel-muted">'+release.affectedProductIds+' '+bi('kaynak ürün kimliği,','source product IDs,')+' '+release.products.length+' '+bi('benzersiz ürün adı.','distinct product names.')+'</p>':'')+'</section></div>'+
      '<details class="intel-release-products" data-release-products><summary>'+bi('Etkilenen ürünler','Affected products')+' · '+release.products.length+'</summary><label>'+bi('Ürün ara','Search products')+'<input type="search" maxlength="100" autocomplete="off"></label><p class="intel-muted" data-products-empty hidden>'+bi('Eşleşen ürün bulunamadı.','No matching products.')+'</p>'+
      groups.map((products,index)=>products.length?'<details data-product-family><summary>'+bi(...productCategories[index].slice(0,2))+' · '+products.length+'</summary><ul lang="en">'+products.map(product=>'<li>'+escape(product)+'</li>').join('')+'</ul></details>':'').join('')+'</details>'+
      '<div class="intel-release-links"><p class="intel-official-action">'+sourceLink(release.url,bi('Resmi sürüm notunu aç','Open official release notes')+' ↗')+'</p>'+officialLinks(release.references.filter(url=>url!==release.url))+'</div></section>';
  }
  const msPage=[microsoftRoute+'index.html',page(microsoftRoute,['Microsoft Güvenlik Yayınları','Microsoft Security Releases'],'Microsoft Patch Tuesday ve diğer güvenlik yayınları.', '<div class="intel">'+nav(patchRoute)+
    '<section class="intel-heading intel-brief-heading intel-ms-heading"><div><h1>Microsoft Patch Tuesday</h1><p>'+bi('Aylık CVRF belgeleri ve ayrı erken güvenlik yayınları.','Monthly CVRF documents and separate early security releases.')+'</p></div>'+visual('microsoft')+'</section>'+
    '<div class="intel-release-list">'+[...sortedReleases].sort((a,b)=>Number(b.monthly)-Number(a.monthly)).map(renderRelease).join('')+'</div></div>','',styles+'<script type="module" src="/portal/advisories.js"></script>')];
  const payload=records.map(record=>{
    const products=[...new Set(record.scopes.map(row=>row.product))];
    const matches=new Map();
    for(const scope of record.scopes){
      if(!scope.affected&&!scope.fixed)continue;
      const product=products.indexOf(scope.product);
      if(!matches.has(product))matches.set(product,new Set());
      const scopedCve=/^CVE-\d{4}-\d{4,}(?=\s|$)/.exec(scope.context??'')?.[0];
      const related=record.cves.indexOf(scopedCve);
      if(related>=0)matches.get(product).add(related);
      else if(record.cves.length===1&&!scopedCve)matches.get(product).add(0);
    }
    return {id:record.id,title:record.title,vendor:record.vendor,vendorName:vendorName(record.vendor),source:record.source,
      products,scope:record.scopes.find(row=>row.fixed)??record.scopes[0]??null,severity:record.severity??'unknown',status:record.status,published:record.published,
      cves:record.cves,kev:hasKev(record),href:advisoryDetail(record),officialUrl:advisoryUrl(record.url),watch:[...matches].map(([product,ids])=>[product,...ids])};
  });
  return {dashboard,vendorMeta,pages:[explorer(false),explorer(true),msPage,...detailRows,[advisoryRoute+'data.json',JSON.stringify(payload)]]};
}
