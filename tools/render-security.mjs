import { readFileSync } from 'node:fs';
import { attribution, defensiveUrl, validId } from './security-data.mjs';
import { securityFreshness, securitySeries } from './security-coverage.mjs';
import { probabilityLabel } from '../portal/security-format.mjs';
import { advisoryRoute, advisoryViews, loadAdvisories, patchRoute } from './render-advisories.mjs';
import { renderWatchlist, watchlistRoute, watchlistTitle } from './render-watchlist.mjs';
import { brandFiles, darkBrandFiles, illustrationFiles, vendorArt } from '../portal/security-brands.mjs';

const escape = value => String(value ?? '').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const bi = (tr,en) => '<span data-tr="'+escape(tr)+'" data-en="'+escape(en)+'">'+escape(tr)+'</span>';
const base = '/security/';
const detailUrl = id => base+'cve/'+id+'/';
const unknown = () => bi('Bilinmiyor','Unknown');
const unavailable = () => bi('Veri yok','Unavailable');
const notEvaluated = () => bi('Bu kapsamda değerlendirilmemiş','Not evaluated in this snapshot');
const date = value => value ? escape(value) : unavailable();
const pct = probabilityLabel;
const fmt = value => value.replaceAll('_',' ');
const nav = [
  [base,'Genel görünüm','Overview'],[base+'cve/','CVE Keşfi','CVE Explorer'],
  [base+'kev/','CISA KEV','CISA KEV'],[base+'vendors/','Üreticiler','Vendors'],
  [advisoryRoute,'Duyurular','Advisories'],[patchRoute,'Yama İstihbaratı','Patch Intelligence'],[watchlistRoute,...watchlistTitle]
];
const definition = () => '<p class="intel-muted">'+bi('CVSS teknik ciddiyeti, EPSS gelecek 30 gündeki tahmini istismar olasılığını, KEV ise bilinen istismar kanıtını gösterir. KEV’de bulunmaması istismar edilmediği anlamına gelmez. Öncelik kararında varlık maruziyetini ve iş etkisini değerlendirin.','CVSS measures technical severity, EPSS estimates exploitation probability over the next 30 days, and KEV documents known exploitation. Absence from KEV does not rule out exploitation. Assess asset exposure and business impact when prioritizing.')+'</p>';
const directive = () => '<p class="intel-notice">'+bi('CISA son tarihleri BOD 22-01 kapsamındaki ABD federal kurumları içindir.','CISA due dates apply to US federal agencies covered by BOD 22-01.')+'</p>';
const severityNames = {CRITICAL:['Kritik','Critical'],HIGH:['Yüksek','High'],MEDIUM:['Orta','Medium'],LOW:['Düşük','Low'],NONE:['Yok','None']};
const severity = record => record.cvss?.severity ? '<span class="intel-badge sev-'+record.cvss.severity.toLowerCase()+'">'+bi(...severityNames[record.cvss.severity])+'</span>' : unknown();
const kevStatus = record => record.kev ? '<span class="intel-badge sev-critical">KEV</span>' : bi('KEV listesinde yok','Not listed in KEV');
const fields = rows => '<dl class="intel-facts">'+rows.map(([tr,en,value])=>'<div><dt>'+bi(tr,en)+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
const sources = [['NIST NVD','https://nvd.nist.gov/vuln'],['CISA KEV','https://www.cisa.gov/known-exploited-vulnerabilities-catalog'],['FIRST EPSS','https://www.first.org/epss/']];
const sourceLinks = () => sources.map(([label,url])=>'<a class="action-link" href="'+url+'">'+label+'</a>').join(' ');
const tracked = [
  ['microsoft','Microsoft'],['cisco','Cisco'],['fortinet','Fortinet'],
  ['vmware','VMware'],['veeam','Veeam'],['commvault','Commvault'],
  ['palo_alto_networks','Palo Alto Networks'],['ubuntu','Ubuntu'],['red_hat','Red Hat'],
  ['google','Google'],['apple','Apple'],['cloudflare','Cloudflare'],
  ['github','GitHub'],['proxmox','Proxmox'],['php','PHP / PHP Group'],['atlassian','Atlassian'],
  ['broadcom','Broadcom'],['oracle','Oracle'],['adobe','Adobe'],['siemens','Siemens'],['proftpd','ProFTPD']
];
export const vendorAssets = [...illustrationFiles,...Object.values(brandFiles),...Object.values(darkBrandFiles)];
const visual = key => {
  const art=vendorArt(key);
  const img=(file,variant='')=>'<img class="intel-vendor-art'+(art.official&&!art.dark?' intel-brand-image':'')+variant+'" src="/portal/'+file+'" width="96" height="76" alt="">';
  return art.url?'<a class="intel-official-brand" href="'+art.url+'" aria-label="'+escape(vendorName(key))+'">'+img(art.file,' intel-brand-light')+img(art.dark,' intel-brand-dark')+'</a>':img(art.file);
};
const vendors = record => attribution(record).vendors;
const vendorName = key => tracked.find(item=>item[0]===key)?.[1] ?? fmt(key);
const cpeLabel = p => escape(fmt(p.vendor)+' / '+fmt(p.product))+' · '+(p.version?escape(p.version):Object.keys(p.range).length?Object.entries(p.range).map(([k,v])=>escape(({versionStartIncluding:'≥',versionStartExcluding:'>',versionEndIncluding:'≤',versionEndExcluding:'<'})[k]+' '+v)).join(' '):unknown());
function applicabilityList(nodes) {
  return '<ul>'+nodes.map(n=>'<li><strong>'+(n.negated?'NOT ':'')+(n.operator??bi('Bağlaç belirtilmemiş','Operator unspecified'))+'</strong>'+
    (n.matches.length?'<ul>'+n.matches.map(p=>'<li>'+cpeLabel(p)+' · '+(p.vulnerable?bi('Etkilenen eşleşme','Vulnerable match'):bi('Platform koşulu','Platform condition'))+'<br><code>'+escape(p.criteria)+'</code></li>').join('')+'</ul>':'')+
    (n.children.length?applicabilityList(n.children):'')+'</li>').join('')+'</ul>';
}
function subnav(route) {
  return '<nav class="intel-nav" aria-labelledby="intel-nav-label"><span id="intel-nav-label" class="intel-sr-only">'+bi('Siber Güvenlik Merkezi','Cyber Security Center')+'</span>'+nav.map(([url,tr,en])=>'<a href="'+url+'"'+(url===route?' aria-current="page"':'')+'>'+bi(tr,en)+'</a>').join('')+'</nav>';
}
function panel(title, content) { return '<section class="intel-panel"><h2>'+bi(...title)+'</h2>'+content+'</section>'; }
function countBy(records, fn) {
  const counts = new Map();
  for(const record of records) for(const key of fn(record)) counts.set(key,(counts.get(key)??0)+1);
  return [...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
}
function chart(entries, tone='blue') {
  if(!entries.some(([,count])=>count)) return '<p class="intel-muted">'+unavailable()+'</p>';
  const max=Math.max(...entries.map(([,count])=>count));
  return '<ul class="intel-bars">'+entries.map(([label,count,key])=>'<li class="'+(key?'sev-'+key.toLowerCase():'')+'"><span>'+label+'</span><meter class="'+tone+'" min="0" max="'+max+'" value="'+count+'" aria-hidden="true"></meter><strong>'+count+'</strong></li>').join('')+'</ul>';
}
function trend(series) {
  const max=Math.max(1,...series.map(row=>row.count??0));
  const total=series.reduce((sum,row)=>sum+(row.count??0),0);
  return '<p class="intel-muted">'+series[0].date+' – '+series.at(-1).date+' UTC · '+total+' '+bi('kayıt','records')+'</p>'+
    '<ul class="intel-bars intel-bars-trend">'+series.map(({date,count,complete})=>'<li><span>'+date.slice(5)+'</span>'+
      (count===null?'<span></span><strong>'+bi('Veri yok','No coverage')+'</strong>':
        '<meter class="blue" min="0" max="'+max+'" value="'+count+'" aria-hidden="true"></meter><strong>'+count+
        (complete?'':' '+bi('(kısmi)','(partial)'))+'</strong>')+'</li>').join('')+'</ul>';
}
function scatter(records) {
  const points=records.filter(r=>r.cvss&&r.epss);
  if(!points.length) return '<p>'+unavailable()+'</p>';
  return '<svg class="intel-scatter" viewBox="0 0 350 145" role="img" aria-labelledby="intel-scatter-title"><title id="intel-scatter-title">CVSS (0–10) × EPSS (0–100%)</title><path d="M42 12v104h292M42 64h292" fill="none" stroke="currentColor" opacity=".35"/><g class="intel-points">'+points.map(r=>'<circle cx="'+(42+r.cvss.score*29.2).toFixed(1)+'" cy="'+(116-r.epss.probability*104).toFixed(1)+'" r="2.5"/>').join('')+'</g><g fill="currentColor" font-size="10"><text x="4" y="16">100%</text><text x="23" y="119">0%</text><text x="42" y="132">0</text><text x="323" y="132">10</text><text x="160" y="141">CVSS</text></g></svg><p class="intel-muted">'+points.length+' '+bi('eşleşen kayıt','matched records')+'</p>';
}
const wrappers = '<link rel="stylesheet" href="/portal/security.css">';
const controls = '<script type="module" src="/portal/security.js"></script>';
function dashboard(snapshot) {
  const {records,coverage,sources: status}=snapshot;
  const recent=records.filter(r=>r.published>=coverage.start&&r.published<=coverage.end);
  const freshness=securityFreshness(snapshot);
  const cveSeries=securitySeries(records,r=>r.published,freshness.successful??snapshot.updated,7,coverage.start+'T23:59:59Z',status.nvdCursor??coverage.end);
  const kevSeries=days=>securitySeries(records,r=>r.kev?.added,status.kevChecked??status.kev,days,'1970-01-01',status.kevChecked??status.kev);
  const scored=records.filter(r=>r.epss?.probability>=.1);
  const counts=countBy(records,vendors);
  const products=countBy(records,r=>[...new Set([...attribution(r).products.map(p=>p.product),...(r.kev?[r.kev.product]:[])].filter(Boolean))]);
  const rankings = [
    [cveSeries.reduce((sum,row)=>sum+(row.count??0),0),'Son 7 UTC günü · anlık görüntü CVE','Last 7 UTC days · snapshot CVEs'],
    [records.filter(r=>r.cvss?.severity==='CRITICAL').length,'Kritik · yerel veri','Critical · snapshot'],
    [records.filter(r=>r.cvss?.severity==='HIGH').length,'Yüksek · yerel veri','High · snapshot'],
    [kevSeries(7).reduce((sum,row)=>sum+(row.count??0),0),'KEV · son 7 UTC günü','KEV · last 7 UTC days'],
    [scored.length+'/'+coverage.epss,'EPSS ≥ %10 · puanlı','EPSS ≥ 10% · scored']
  ];
  const missing=records.filter(r=>!r.cvss?.severity).length;
  const missingVendor=records.filter(r=>!attribution(r).primary).length;
  const missingProduct=records.filter(r=>!r.kev?.product&&!attribution(r).products.length).length;
  const coverageText=coverage.nvdMode==='incremental'
    ? bi('Anlık görüntü geçmiş CVE kayıtlarını korur. Artımlı NVD verisinin doğrulanmış UTC sınırı: '+(status.nvdCursor??'—')+'. Son tamamlanan penceredeki ham kayıt: '+(coverage.nvdDeltaRaw??'—')+'.',
      'The snapshot retains historical CVEs. Verified NVD incremental data through '+(status.nvdCursor??'—')+' UTC. Raw records in the latest completed window: '+(coverage.nvdDeltaRaw??'—')+'.')
    : bi('NVD, 24 saatte '+coverage.nvd+' ham kayıt döndürdü. Reddedilmiş kayıtlar çıkarılıp CVE kimlikleri tekilleştirildikten sonra UTC yayın tarihi penceresine uyan '+recent.length+' kayıt kaldı. Başlangıç ve bitiş günleri kısmi.','NVD returned '+coverage.nvd+' raw records in 24 hours. After excluding rejected records and deduplicating IDs, '+recent.length+' records fall within the UTC publication dates. The first and last days are partial.');
  const epssText=Number.isInteger(coverage.epssCurrent)
    ? bi('Günlük FIRST dosyasında bu anlık görüntüdeki '+coverage.epssRequested+' CVE kimliğinin '+coverage.epssCurrent+' tanesiyle eşleşme bulundu. Eksik puan düşük olasılık anlamına gelmez.',
      'The daily FIRST file matched '+coverage.epssCurrent+' of '+coverage.epssRequested+' snapshot CVE IDs. Missing scores do not indicate low probability.')
    : bi('EPSS, '+coverage.epssRequested+' sorgudan '+coverage.epss+' puan sağladı ('+records.length+' toplam CVE). Eksik puan düşük olasılık anlamına gelmez.','EPSS returned '+coverage.epss+' scores from '+coverage.epssRequested+' queried IDs ('+records.length+' total CVEs). Missing scores do not indicate low probability.');
  const priority=records.filter(r=>r.kev&&(r.cvss?.severity==='CRITICAL'||r.epss?.probability>=.1))
    .sort((a,b)=>Number(b.cvss?.severity==='CRITICAL')-Number(a.cvss?.severity==='CRITICAL')||(b.epss?.probability??-1)-(a.epss?.probability??-1)||b.kev.added.localeCompare(a.kev.added)||a.id.localeCompare(b.id)).slice(0,5);
  const clock=value=>value?'<time datetime="'+escape(value)+'" title="'+escape(value)+'">'+escape(value.slice(0,10)+(value.length>10?' · '+value.slice(11,16)+' UTC':''))+'</time>':unknown();
  const freshCard=(tr,en,value)=>'<div><strong>'+bi(tr,en)+'</strong>'+clock(value)+'</div>';
  return '<section class="intel-hero"><div><p class="intel-kicker">'+bi('ZAFİYET İSTİHBARATI','VULNERABILITY INTELLIGENCE')+'</p><h1>'+bi('Siber Güvenlik Merkezi','Cyber Security Center')+'</h1><p>'+bi('Yayımlanan açıkları, bilinen istismarları ve istismar olasılığını tek görünümde inceleyin.','Review newly published vulnerabilities, known exploitation and exploitation probability in one place.')+'</p><div class="intel-hero-links"><a class="action-link" href="/security/cve/">'+bi('CVE keşfine başla','Explore CVEs')+' →</a><a href="/security/kev/">'+bi('KEV kataloğu','KEV catalog')+'</a></div></div><img src="/portal/security-intel.svg" alt="" width="430" height="240"></section>'+
    '<section class="intel-metrics">'+rankings.map(([n,tr,en],i)=>'<div class="'+(['','sev-critical','sev-high'][i]??'')+'"><strong>'+n+'</strong><span>'+bi(tr,en)+'</span></div>').join('')+'</section>'+
    '<section class="intel-fresh" data-intel-updated="'+escape(snapshot.updated)+'" data-intel-watermark="'+escape(freshness.watermark)+'">'+
      (snapshot.lastFailure?'<p class="intel-notice">'+bi('Son toplama başarısız. Geçerli önceki veri korunuyor.','Latest collection failed. Previous valid data is retained.')+' '+escape(snapshot.lastFailure.sources.join(', '))+'</p>':'')+
      '<p class="intel-notice" data-intel-stale hidden>'+bi('Veri anlık görüntüsü en az 48 saatlik.','The snapshot is at least 48 hours old.')+'</p>'+
      '<p class="intel-notice" data-intel-backlog-warning hidden>'+bi('NVD işleme sınırı en az 48 saat geride.','The NVD processing watermark is at least 48 hours behind.')+'</p>'+
      freshCard('Anlık görüntü oluşturma','Snapshot created',snapshot.updated)+
      freshCard('Son başarılı kaynak kontrolü','Last successful source check',freshness.successful)+
      freshCard('Son kaydedilmiş toplama denemesi','Last recorded collection attempt',freshness.attempted)+
      freshCard('NVD işlenen son UTC sınırı','NVD processed through UTC',freshness.watermark)+
      '<div><strong>'+bi('NVD bekleyen aralık','NVD backlog')+'</strong><span data-intel-backlog>'+unknown()+'</span></div>'+
      freshCard('NVD başarılı kontrol','NVD successful check',freshness.sourceTimes[0])+
      freshCard('CISA KEV başarılı kontrol','CISA KEV successful check',freshness.sourceTimes[1])+
      freshCard('CISA KEV katalog yayını','CISA KEV catalog release',status.kev)+
      freshCard('FIRST EPSS puan tarihi','FIRST EPSS score date',status.epss)+
      (status.epssChecked?freshCard('FIRST EPSS başarılı kontrol','FIRST EPSS successful check',status.epssChecked):
        '<div><strong>'+bi('FIRST EPSS başarılı kontrol','FIRST EPSS successful check')+'</strong>'+
        bi('Önceki snapshot kontrol saatini kaydetmedi.','The earlier snapshot did not record a check time.')+'</div>')+'</section>'+
    '<details class="intel-panel intel-coverage"><summary>'+bi('Veri kapsamı','Data coverage')+' · '+records.length+' '+bi('benzersiz CVE','unique CVEs')+'</summary><p>'+coverageText+'</p><p>'+bi('Tam KEV kataloğu '+coverage.kev+' kayıt içeriyor. İlk toplamada bunların '+(coverage.nvdKev??0)+' tanesi NVD ile ayrıca zenginleştirildi. Ciddiyeti bilinmeyen '+missing+'/'+records.length+' kayıt var.','The full KEV catalog has '+coverage.kev+' entries. '+(coverage.nvdKev??0)+' received separate NVD enrichment in the initial collection. Severity is unknown for '+missing+'/'+records.length+' records.')+'</p><p>'+epssText+'</p><p>'+
      bi('Eksik üretici: '+missingVendor+' · Eksik ürün: '+missingProduct+' · Eksik EPSS: '+(records.length-coverage.epss),
        'Missing primary vendor: '+missingVendor+' · Missing product: '+missingProduct+' · Missing EPSS: '+(records.length-coverage.epss))+'</p></details>'+
    panel(['İnceleme önceliği','Review priority'],'<p class="intel-muted">'+bi('Yerel veri içinde KEV kaydı ve kritik CVSS veya en az %10 EPSS. Önce kritik, ardından EPSS ve KEV eklenme tarihi.','Within this snapshot: KEV-listed with either critical severity or EPSS ≥ 10%. Sorted by critical severity, then EPSS and date added.')+'</p><ul class="intel-priority">'+priority.map(r=>'<li><a href="'+detailUrl(r.id)+'">'+r.id+'</a><span class="intel-priority-vendor">'+visual(attribution(r).primary)+escape(r.kev.vendor)+'</span>'+severity(r)+'<span>EPSS '+(r.epss?pct(r.epss.probability):unavailable())+'</span></li>').join('')+'</ul>')+
    '<div class="intel-charts">'+
     panel(['CVE yayınları · UTC','CVE publications · UTC'],trend(cveSeries))+
     panel(['Ciddiyet dağılımı','Severity distribution'],chart(countBy(records,r=>[r.cvss?.severity??'UNKNOWN']).map(([key,n])=>[key==='UNKNOWN'?unknown():bi(...severityNames[key]),n,key]),'severity'))+
     panel(['KEV eklenme tarihi · UTC','KEV date added · UTC'],'<label class="intel-range">'+bi('Dönem','Range')+' <select data-intel-range><option value="7" data-tr="7 gün" data-en="7 days">7 gün</option><option value="30" data-tr="30 gün" data-en="30 days">30 days</option></select></label>'+[7,30].map(days=>'<div data-intel-period="'+days+'"'+(days===7?'':' hidden')+'>'+trend(kevSeries(days))+'</div>').join(''))+
     panel(['Üretici dağılımı','Vendor distribution'],chart(counts.slice(0,7).map(([k,n])=>[escape(tracked.find(x=>x[0]===k)?.[1]??fmt(k)),n])))+
     panel(['CVSS ve EPSS','CVSS versus EPSS'],scatter(records))+
     panel(['Ürün dağılımı','Product distribution'],chart(products.slice(0,7).map(([k,n])=>[escape(fmt(k)),n])))+'</div>'+
    panel(['Kaynaklar ve metrikler','Sources and metrics'],definition()+sourceLinks()+'<p class="intel-muted">This product uses data from the NVD API but is not endorsed or certified by the NVD.</p>');
}
function filter(tr,en,control) { return '<label><span>'+bi(tr,en)+'</span>'+control+'</label>'; }
function explorer(kev) {
  return '<section class="intel-heading"><h1>'+ (kev?bi('Bilinen İstismar Edilen Açıklar','Known Exploited Vulnerabilities'):bi('CVE Keşfi','CVE Explorer'))+'</h1>'+
    (kev?directive():definition())+'</section><section class="intel-panel" data-intel-explorer="'+(kev?'kev':'cve')+'"><div class="intel-searchbar">'+
    filter('CVE, üretici, ürün veya açıklama','CVE, vendor, product or description','<input type="search" id="intel-query" maxlength="120" autocomplete="off">')+
    '<button id="intel-clear" type="button">'+bi('Filtreleri temizle','Clear filters')+'</button></div><details class="intel-advanced"><summary>'+bi('Gelişmiş filtreler','Advanced filters')+' <span id="intel-active">0</span></summary><div class="intel-filters">'+
    filter('Üretici','Vendor','<select id="intel-vendor"><option value="">—</option></select>')+
    filter('Ürün','Product','<input type="search" id="intel-product" maxlength="80" autocomplete="off">')+
    filter('Ciddiyet','Severity','<select id="intel-severity"><option value="">—</option>'+Object.entries(severityNames).map(([key,[tr,en]])=>'<option value="'+key+'" data-tr="'+escape(tr)+'" data-en="'+en+'">'+escape(tr)+'</option>').join('')+'</select>')+
    filter('CVSS min.','Min CVSS','<input type="number" min="0" max="10" step="0.1" id="intel-cvss-min">')+
    filter('CVSS maks.','Max CVSS','<input type="number" min="0" max="10" step="0.1" id="intel-cvss-max">')+
    filter('EPSS min. %','Min EPSS %','<input type="number" min="0" max="100" step="0.1" id="intel-epss-min">')+
    filter('EPSS maks. %','Max EPSS %','<input type="number" min="0" max="100" step="0.1" id="intel-epss-max">')+
    (kev?'':filter('KEV durumu','KEV status','<select id="intel-kev"><option value="">—</option><option value="yes">KEV</option><option value="no" data-tr="KEV listesinde yok" data-en="Not listed in KEV">KEV listesinde yok</option></select>'))+
    filter(kev?'Eklenme başlangıcı':'Yayın başlangıcı',kev?'Added from':'Published from','<input type="date" id="intel-since">')+
    filter(kev?'Eklenme bitişi':'Yayın bitişi',kev?'Added through':'Published through','<input type="date" id="intel-until">')+
    filter('Sıralama','Sort','<select id="intel-sort">'+(kev?'<option value="added" data-tr="KEV eklenme tarihi" data-en="KEV date added">KEV eklenme tarihi</option>':'<option value="published" data-tr="Yayın tarihi" data-en="Publication date">Yayın tarihi</option>')+'<option value="cvss">CVSS ↓</option><option value="epss">EPSS ↓</option><option value="id">CVE ID ↑</option></select>')+
    '</div></details><p class="intel-muted" id="intel-status" role="status"></p><div id="intel-results"></div><div class="intel-pagination"><button type="button" id="intel-prev">'+bi('Önceki','Previous')+'</button><span id="intel-page"></span><button type="button" id="intel-next">'+bi('Sonraki','Next')+'</button></div></section>';
}
function detail(record,snapshot) {
  const nvd='https://nvd.nist.gov/vuln/detail/'+record.id;
  const cve='https://www.cve.org/CVERecord?id='+record.id;
  const cvss=record.cvss;
  const kev=record.kev;
  const attributed=attribution(record);
  const refs=[...(record.references??[]),...(attributed.source?record.advisoryAttribution.references:[])].map(defensiveUrl).filter(Boolean);
  const {primary,products:direct}=attributed;
  const advisoryLabel=bi('Resmî üretici duyurusu','Official vendor advisory');
  const identity=primary?'<div class="intel-identity">'+visual(primary)+'<div><small>'+bi('Ana üretici','Primary vendor')+' · '+(kev?'CISA KEV':attributed.source?advisoryLabel:'NVD')+'</small><br><a href="/security/cve/?vendor='+encodeURIComponent(primary)+'">'+escape(kev?.vendor||vendorName(primary))+'</a></div></div>':'';
  return '<section class="intel-heading intel-detail-heading"><div><p class="intel-kicker">'+bi('Zafiyet kaydı','Vulnerability record')+'</p><h1>'+record.id+'</h1><p class="intel-summary">'+severity(record)+' <span>CVSS '+(cvss?cvss.score+' · v'+escape(cvss.version):unavailable())+'</span> <span>EPSS '+(record.epss?pct(record.epss.probability):unavailable())+'</span> '+kevStatus(record)+'</p></div>'+identity+'</section>'+
    (record.nvdRejected?'<p class="intel-notice">'+bi('NVD kaydı reddedildi. CVE bağlantısı geçmiş kayıtlar için korunuyor.','NVD rejected this record. Its CVE link remains available for historical references.')+'</p>':'')+
    '<div class="intel-detail-grid">'+panel(['CVE bilgisi','CVE record'],fields([
      ['Yayın tarihi','Publication date',date(record.published)],['Son değişiklik','Last modified',date(record.modified)],
      ['CVSS','CVSS',cvss?cvss.score+' · v'+escape(cvss.version):notEvaluated()],
      ['CVSS kaynağı','CVSS source',cvss?(cvss.source==='nvd@nist.gov'?'NIST NVD · ':'')+escape(cvss.source):unavailable()],
      ['CVSS vektörü','CVSS vector',cvss?'<code>'+escape(cvss.vector)+'</code>':unavailable()],
      ['EPSS olasılığı','EPSS probability',record.epss?pct(record.epss.probability):unavailable()],
      ['EPSS yüzdelik dilimi','EPSS percentile',record.epss?pct(record.epss.percentile):unavailable()],
      ['EPSS puan tarihi','EPSS score date',date(record.epss?.date)]
    ]))+panel(['Resmi açıklama','Official description'],'<p lang="en">'+(record.description?escape(record.description):unavailable())+'</p><p class="intel-muted">'+escape(record.descriptionSource)+(record.description?' · '+bi('Özgün dil: İngilizce','Source language: English'):'')+'</p>'+definition())+
    panel(['Etkilenen ürünler','Affected products'],(kev?'<p>CISA KEV · '+escape(kev.vendor)+' / '+escape(kev.product)+'</p>':'')+
      (direct.length?'<p>'+(attributed.source?advisoryLabel:bi('Doğrudan NVD eşleşmeleri','Direct NVD matches'))+'</p><ul class="intel-affected">'+direct.map(p=>'<li>'+(attributed.source?escape(p.product):cpeLabel(p))+'</li>').join('')+'</ul>':'')+
      (kev&&record.applicability&&record.products.length>direct.length?'<p class="intel-notice">'+bi('NVD ayrıca CISA üreticisiyle örtüşmeyen CPE eşleşmeleri bildiriyor. Bunlar aşağıdaki kaynak gruplarında gösterilir ve doğrulanmış üretici sayımına alınmaz.','NVD also reports CPE matches outside the CISA vendor. They are shown in the source groups below and excluded from verified vendor counts.')+'</p>':'')+
      (record.applicability?.length?'<details><summary>'+bi('NVD koşulları ve CPE grupları','NVD applicability and CPE groups')+'</summary><p class="intel-muted">'+bi('Üst düzey gruplar alternatiftir. Koşullar grup bağlaçlarıyla birlikte değerlendirilir.','Top-level groups are alternatives. Evaluate conditions using each group’s operator.')+'</p>'+applicabilityList(record.applicability)+'</details>':!record.applicability&&record.products.length?'<p>'+bi('Eski anlık görüntü CPE grup koşullarını saklamıyor. Uygulanabilirlik için NVD kaydına bakın.','The older snapshot lacks CPE group conditions. See the NVD record for applicability.')+'</p>':!kev?'<p>'+unavailable()+'</p>':''))+
    panel(['Savunma ve resmi duyurular','Defense and official advisories'],(kev?directive()+fields([
       ['KEV eklenme tarihi','KEV date added',date(kev.added)],['CISA son tarihi','CISA due date',date(kev.due)],
       ['Fidye yazılımı kullanımı','Ransomware campaign use',kev.ransomware==='Known'?bi('Bilinen','Known'):unknown()]
    ])+'<h3>'+bi('CISA gerekli eylem','CISA required action')+'</h3><p lang="en">'+escape(kev.action)+'</p>':'<p>'+bi('Yama ve azaltım bilgileri için aşağıdaki resmi kayıtlara bakın.','Consult the official records below for patch and mitigation information.')+'</p>')+
    '<ul>'+[nvd,cve,...new Set(refs)].map(url=>'<li><a href="'+escape(url)+'">'+escape(new URL(url).hostname)+' <span aria-hidden="true">↗</span></a></li>').join('')+'</ul><p class="intel-muted">'+bi('Toplama zamanı','Collected at')+' · '+date(snapshot.updated)+'</p>')+'</div>';
}
function vendorPage(snapshot,vendorMeta) {
  const recent=r=>r.published>=snapshot.coverage.start&&r.published<=snapshot.coverage.end;
  return '<section class="intel-heading"><h1>'+bi('Üretici Görünümü','Vendor Overview')+'</h1><p>'+bi('Sayılar yerel veri kapsamını yansıtır. Kayıt bulunmaması üreticide açık olmadığı anlamına gelmez.','Counts reflect the local snapshot. No collected record does not mean a vendor has no vulnerabilities.')+'</p></section><div class="intel-vendors">'+
    tracked.map(([key,name])=>{
      const mapped=snapshot.records.filter(r=>vendors(r).includes(key));
      return '<article class="intel-vendor intel-panel">'+visual(key)+'<h2><a class="intel-vendor-link" href="/security/cve/?vendor='+key+'">'+name+'</a></h2>'+
       (mapped.length?fields([['Kayıt','Records',mapped.length],['Kritik','Critical',mapped.filter(r=>r.cvss?.severity==='CRITICAL').length],['Yüksek','High',mapped.filter(r=>r.cvss?.severity==='HIGH').length],['KEV','KEV',mapped.filter(r=>r.kev).length],['Yeni yayın','Recent publications',mapped.filter(recent).length],['Ciddiyet belirsiz','Unknown severity',mapped.filter(r=>!r.cvss?.severity).length]]):'<p>'+bi('Eşleşen kayıt yok','No matching records')+'</p>')+
       vendorMeta(key)+'<span class="intel-kicker" aria-hidden="true">'+bi('CVE kayıtlarını aç','View CVEs')+' →</span></article>';
    }).join('')+'</div><p class="intel-muted">'+bi('Markalar sahiplerine aittir ve tanımlama amacıyla kullanılır. Portalın üreticilerle kurumsal bağı veya sponsorluk ilişkisi yoktur.','Trademarks belong to their owners and are used for identification. The portal is independent of the vendors and has no sponsorship relationship.')+' <a href="https://www.php.net/download-logos.php">PHP logo · Colin Viebrock</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a> · '+bi('değişiklik yok','unmodified')+'</p>';
}

export function homepageSecurity() {
  return '<section class="portal-tool-strip"><div class="section-heading"><h2>'+bi('Siber Güvenlik','Cyber Security')+'</h2><a class="radar-jump" href="/security/">'+bi('Güvenlik merkezi','Security Center')+' →</a></div><div class="portal-tool-links">'+nav.slice(1,4).map(([href,tr,en])=>'<a href="'+href+'">'+bi(tr,en)+'</a>').join('')+'</div></section>';
}
export function renderSecurity(root,page) {
  const snapshot=JSON.parse(readFileSync(new URL('content/security-snapshot.json',root),'utf8'));
  const records=snapshot.records.filter(r=>validId(r.id));
  const index=records.map(r=>{
    const match=attribution(r);
    const products=[...new Set([...match.products.map(p=>p.product),...(r.kev?[r.kev.product]:[])])];
    const row=[r.id,r.published,r.description,r.cvss?.score??null,r.cvss?.severity??null,r.epss?.probability??null,match.vendors,products,r.kev,match.primary];
    // Single-vendor rows already have enough information. Retain pair identity when several vendors share a CVE.
    if(match.vendors.length>1)row.push(match.products.map(p=>[match.vendors.indexOf(p.vendor),products.indexOf(p.product)]));
    return row;
  });
  const advisorySources=loadAdvisories(root);
  const advisories=advisoryViews(advisorySources,records,{escape,bi,visual,vendorName,nav:subnav,page});
  const views=[dashboard(snapshot)+advisories.dashboard,explorer(false),explorer(true),vendorPage(snapshot,advisories.vendorMeta)];
  const render=(route,title,body)=>[route+'index.html',page(route,title,'NIST NVD, CISA KEV ve FIRST EPSS zafiyet verileri.', '<div class="intel">'+subnav(route)+body+'</div>','',wrappers+controls)];
  return [
    ...nav.slice(0,views.length).map(([route,tr,en],i)=>render(route,[tr,en],views[i])),
    ...advisories.pages,
    renderWatchlist(page,subnav,bi,{securityUpdated:snapshot.updated,advisoryUpdated:Object.values(advisorySources).map(s=>s.updated).filter(Boolean).sort()[0]}),
    ...records.map(r=>render(detailUrl(r.id),[r.id,r.id],detail(r,snapshot))),
    ['/security/data.json',JSON.stringify({records:index,vendors:Object.fromEntries(tracked.map(([id,name])=>[id,name]))})]
  ];
}
