import { readFileSync } from 'node:fs';
import { attribution, defensiveUrl, validId } from './security-data.mjs';
import { securityFreshness, securitySeries } from './security-coverage.mjs';
import { severityDonut, scoreDistribution } from './security-viz.mjs';
import { commandGlobe } from './command-art.mjs';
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
function trend(series, route) {
  const max=Math.max(1,...series.map(row=>row.count??0));
  const total=series.reduce((sum,row)=>sum+(row.count??0),0);
  const spacing=555/series.length;
  const columns=series.map(({count,complete},i)=>{
    const x=42+i*spacing+spacing*.24;
    const width=spacing*.52;
    const height=count==null?5:Math.max(2,count/max*112);
    const kind=count==null?'missing':count===0&&complete?'zero':complete?'complete':'partial';
    return '<g data-chart-day="'+series[i].date+'"><rect class="chart-hit" x="'+(42+i*spacing)+'" y="12" width="'+spacing+'" height="124"/>'+
      '<rect class="'+kind+'" x="'+x+'" y="'+(132-height)+'" width="'+width+'" height="'+height+'"/></g>';
  }).join('');
  return '<p class="intel-muted">'+series[0].date+' – '+series.at(-1).date+' UTC · '+total+' '+bi('kayıt','records')+'</p>'+
    '<svg class="intel-timeline" viewBox="0 0 600 161" aria-hidden="true"><path d="M42 20H600M42 57H600M42 94H600M42 132H600"/>'+columns+
      '<text x="36" y="24" text-anchor="end">'+max+'</text><text x="36" y="136" text-anchor="end">0</text>'+
      '<text x="42" y="154">'+series[0].date.slice(5)+'</text><text x="596" y="154" text-anchor="end">'+series.at(-1).date.slice(5)+'</text></svg>'+
    '<div class="intel-chart-key" aria-hidden="true"><span>'+bi('Tam gün','Complete day')+'</span><span>'+bi('Kısmi kapsam','Partial coverage')+'</span><span>'+bi('Veri yok','No coverage')+'</span><span>'+bi('Sıfır kayıt','Zero records')+'</span></div>'+
    '<div class="chart-day-control"><label>'+bi('UTC günü','UTC day')+' <select data-chart-date>'+
    series.map(({date},i)=>'<option'+(i===series.length-1?' selected':'')+'>'+date+'</option>').join('')+'</select></label>'+
    '<div class="chart-day-readout" aria-live="polite">'+series.map(({date,count,complete},i)=>
      '<div data-day-value="'+date+'"'+(i===series.length-1?'':' hidden')+'>'+
      (count===null?bi('Kapsam yok','No coverage'):'<strong>'+count+'</strong> '+bi('kayıt','records')+' · '+
        (complete?bi('Tam gün','Complete day'):bi('Kısmi kapsam','Partial coverage')))+
      (count>0?' <a href="'+route+'?day='+date+'">'+bi('Kayıtları aç','View records')+' ↗</a>':'')+'</div>').join('')+
    '</div></div>';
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
  const feed=panel(['İnceleme önceliği','Review priority'],'<p class="intel-muted">'+bi('KEV listesinde ve kritik CVSS veya en az %10 EPSS.','KEV-listed with critical CVSS or EPSS ≥ 10%.')+'</p><ul class="intel-priority">'+priority.map(r=>'<li><a href="'+detailUrl(r.id)+'">'+r.id+'</a><span class="intel-priority-vendor">'+visual(attribution(r).primary)+escape(r.kev.vendor)+'</span>'+severity(r)+'<span>EPSS '+(r.epss?pct(r.epss.probability):unavailable())+'</span></li>').join('')+'</ul>');
  return '<div class="security-workspace"><div class="security-primary"><section class="experience-console security-console">'+commandGlobe()+'<div><p class="eyebrow">'+bi('ZAFİYET İSTİHBARATI','VULNERABILITY INTELLIGENCE')+'</p><h1>'+bi('Cyber Intelligence Center','Cyber Intelligence Center')+'</h1><p>'+bi('NIST NVD, CISA KEV ve FIRST EPSS verilerini aynı kapsamda inceleyin.','Explore published vulnerabilities, known exploitation and exploitation probability.')+'</p><div class="intel-hero-links"><a class="action-link" href="/security/cve/">'+bi('CVE’leri incele','Explore CVEs')+' →</a><a href="/security/kev/">'+bi('KEV kataloğu','KEV catalog')+'</a></div></div><small>'+bi('Temsili ağ görseli','Illustrative network')+'</small></section>'+
    '<section class="intel-metrics">'+[[records.length,'Toplam CVE','Total CVEs'],rankings[3],rankings[1],rankings[2],rankings[4]].map(([n,tr,en],i)=>'<div><b aria-hidden="true">'+['▤','◇','!','△','◎'][i]+'</b><strong>'+n+'</strong><span>'+bi(tr,en)+'</span></div>').join('')+'</section>'+
    '<section class="intel-fresh" data-intel-updated="'+escape(snapshot.updated)+'" data-intel-watermark="'+escape(freshness.watermark)+'">'+
      (snapshot.lastFailure?'<p class="intel-notice">'+bi('Son toplama başarısız. Geçerli önceki veri korunuyor.','Latest collection failed. Previous valid data is retained.')+' '+escape(snapshot.lastFailure.sources.join(', '))+'</p>':'')+
      '<p class="intel-notice" data-intel-stale hidden>'+bi('Veri anlık görüntüsü en az 48 saatlik.','The snapshot is at least 48 hours old.')+'</p>'+
      '<p class="intel-notice" data-intel-backlog-warning hidden>'+bi('NVD işleme sınırı en az 48 saat geride.','The NVD processing watermark is at least 48 hours behind.')+'</p>'+
      freshCard('Anlık görüntü oluşturma','Snapshot created',snapshot.updated)+
      freshCard('Son başarılı kaynak kontrolü','Last successful source check',freshness.successful)+
      freshCard('NVD işlenen son UTC sınırı','NVD processed through UTC',freshness.watermark)+
      '<div><strong>'+bi('NVD bekleyen aralık','NVD backlog')+'</strong><span data-intel-backlog>'+unknown()+'</span></div>'+
      '<details class="intel-health-details"><summary>'+bi('Sağlayıcı ve kontrol ayrıntıları','Provider and check details')+'</summary><div>'+
      freshCard('Son kaydedilmiş toplama denemesi','Last recorded collection attempt',freshness.attempted)+
      freshCard('NVD başarılı kontrol','NVD successful check',freshness.sourceTimes[0])+
      freshCard('CISA KEV başarılı kontrol','CISA KEV successful check',freshness.sourceTimes[1])+
      freshCard('CISA KEV katalog yayını','CISA KEV catalog release',status.kev)+
      freshCard('FIRST EPSS puan tarihi','FIRST EPSS score date',status.epss)+
      (status.epssChecked?freshCard('FIRST EPSS başarılı kontrol','FIRST EPSS successful check',status.epssChecked):
        '<div><strong>'+bi('FIRST EPSS başarılı kontrol','FIRST EPSS successful check')+'</strong>'+
        bi('Önceki snapshot kontrol saatini kaydetmedi.','The earlier snapshot did not record a check time.')+'</div>')+'</div></details></section>'+
    '<details class="intel-panel intel-coverage"><summary>'+bi('Veri kapsamı','Data coverage')+' · '+records.length+' '+bi('benzersiz CVE','unique CVEs')+'</summary><p>'+coverageText+'</p><p>'+bi('Tam KEV kataloğu '+coverage.kev+' kayıt içeriyor. İlk toplamada bunların '+(coverage.nvdKev??0)+' tanesi NVD ile ayrıca zenginleştirildi. Ciddiyeti bilinmeyen '+missing+'/'+records.length+' kayıt var.','The full KEV catalog has '+coverage.kev+' entries. '+(coverage.nvdKev??0)+' received separate NVD enrichment in the initial collection. Severity is unknown for '+missing+'/'+records.length+' records.')+'</p><p>'+epssText+'</p><p>'+
      bi('Eksik üretici: '+missingVendor+' · Eksik ürün: '+missingProduct+' · Eksik EPSS: '+(records.length-coverage.epss),
        'Missing primary vendor: '+missingVendor+' · Missing product: '+missingProduct+' · Missing EPSS: '+(records.length-coverage.epss))+'</p></details>'+
    '<div class="intel-command-grid"><section class="intel-panel"><header><h2>'+bi('Yayın ve KEV eğilimi','Publication & KEV trends')+'</h2>'+
      '<label>'+bi('Seri','Series')+' <select data-intel-range><option value="cve" data-tr="CVE · 7 gün" data-en="CVE · 7 days">CVE · 7 gün</option><option value="7" data-tr="KEV · 7 gün" data-en="KEV · 7 days">KEV · 7 gün</option><option value="30" data-tr="KEV · 30 gün" data-en="KEV · 30 days">KEV · 30 gün</option></select></label></header>'+
      '<div data-intel-period="cve">'+trend(cveSeries,'/security/cve/')+'</div>'+[7,30].map(days=>'<div data-intel-period="'+days+'" hidden>'+trend(kevSeries(days),'/security/kev/')+'</div>').join('')+'</section>'+
    panel(['Ciddiyet dağılımı','Severity distribution'],severityDonut(records,severityNames,bi))+
    panel(['CVSS ve EPSS yoğunluğu','CVSS and EPSS density'],scoreDistribution(records,bi))+'</div>'+
    '<div class="intel-charts">'+
     panel(['Üretici dağılımı','Vendor distribution'],chart(counts.slice(0,7).map(([k,n])=>[escape(tracked.find(x=>x[0]===k)?.[1]??fmt(k)),n])))+
     panel(['Ürün dağılımı','Product distribution'],chart(products.slice(0,7).map(([k,n])=>[escape(fmt(k)),n])))+'</div>'+
    panel(['Kaynaklar ve metrikler','Sources and metrics'],definition()+sourceLinks()+'<p class="intel-muted">This product uses data from the NVD API but is not endorsed or certified by the NVD.</p>')+
    '</div><aside class="security-priority">'+feed+'</aside></div>';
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
  const render=(route,title,body)=>[route+'index.html',page(route,title,'NIST NVD, CISA KEV ve FIRST EPSS zafiyet verileri.', '<div class="intel">'+subnav(route)+body+'</div>',route===base?'class="experience experience-security"':'',wrappers+controls)];
  return [
    ...nav.slice(0,views.length).map(([route,tr,en],i)=>render(route,[tr,en],views[i])),
    ...advisories.pages,
    renderWatchlist(page,subnav,bi,{securityUpdated:snapshot.updated,advisoryUpdated:Object.values(advisorySources).map(s=>s.updated).filter(Boolean).sort()[0]}),
    ...records.map(r=>render(detailUrl(r.id),[r.id,r.id],detail(r,snapshot))),
    ['/security/data.json',JSON.stringify({records:index,vendors:Object.fromEntries(tracked.map(([id,name])=>[id,name]))})]
  ];
}
