import { freshnessAge, probabilityLabel } from './security-format.mjs';
import { vendorArt } from './security-brands.mjs';

const el = id => document.getElementById('intel-'+id);
const source = document.querySelector('[data-intel-updated]');
if (source) {
  source.querySelector('[data-intel-stale]').hidden = !freshnessAge(source.dataset.intelUpdated)?.stale;
  const backlog = freshnessAge(source.dataset.intelWatermark);
  if (backlog) {
    source.querySelector('[data-intel-backlog]').textContent = backlog.hours + ' h';
    source.querySelector('[data-intel-backlog-warning]').hidden = !backlog.stale;
  }
}
const range=document.querySelector('[data-intel-range]');
range?.addEventListener('change',()=>{
  document.querySelectorAll('[data-intel-period]').forEach(period=>{period.hidden=period.dataset.intelPeriod!==range.value;});
});
for(const period of document.querySelectorAll('[data-intel-period]')) {
  const select=period.querySelector('[data-chart-date]');
  const update=()=>{
    for(const value of period.querySelectorAll('[data-day-value]'))value.hidden=value.dataset.dayValue!==select.value;
    for(const bar of period.querySelectorAll('[data-chart-day]'))bar.toggleAttribute('data-selected',bar.dataset.chartDay===select.value);
  };
  select.addEventListener('change',update);
  period.addEventListener('click',event=>{
    const day=event.target.closest('[data-chart-day]')?.dataset.chartDay;
    if(day){select.value=day;update();}
  });
  update();
}
const explorer = document.querySelector('[data-intel-explorer]');

function node(tag,value,className) {
  const element=document.createElement(tag);
  if(value!=null) element.textContent=value;
  if(className) element.className=className;
  return element;
}
const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[_-]/g,' ');
const words = {
  tr:{result:'kayıt',empty:'Filtrelere uyan kayıt yok.',loading:'Kayıtlar yükleniyor…',error:'Yerel veri yüklenemedi.',missing:'Veri yok',noKev:'KEV listesinde yok',vendor:'Üretici / ürün',severity:'Ciddiyet',published:'Yayın',added:'KEV eklenme',due:'Son tarih',action:'Gerekli eylem',ransom:'Fidye yazılımı',known:'Bilinen',unknown:'Bilinmiyor',CRITICAL:'Kritik',HIGH:'Yüksek',MEDIUM:'Orta',LOW:'Düşük',NONE:'Yok'},
  en:{result:'records',empty:'No records match these filters.',loading:'Loading records…',error:'The local dataset could not be loaded.',missing:'Unavailable',noKev:'Not listed in KEV',vendor:'Vendor / product',severity:'Severity',published:'Published',added:'KEV added',due:'Due date',action:'Required action',ransom:'Ransomware',known:'Known',unknown:'Unknown',CRITICAL:'Critical',HIGH:'High',MEDIUM:'Medium',LOW:'Low',NONE:'None'}
};
const language = ()=>words[document.documentElement.lang]??words.tr;
const pageSize=20;
if (explorer) initialize();

async function initialize() {
  const kevOnly=explorer.dataset.intelExplorer==='kev';
  el('status').textContent=language().loading;
  let records, vendors;
  try {
    const response=await fetch('/security/data.json');
    if(!response.ok) throw Error('Snapshot unavailable');
    ({records,vendors}=await response.json());
  } catch {
    el('status').textContent=language().error;
    return;
  }
  const vendorName=key=>vendors[key]??key.replaceAll('_',' ');
  const rows=records.filter(r=>!kevOnly||r[8]).map(r=>({
    id:r[0],published:r[1],cvss:r[3],severity:r[4],epss:r[5],vendors:r[6],products:r[7],kev:r[8],primary:r[9],
    searchable:normalize([r[0],r[2],...r[6].map(vendorName),...r[7]].join(' ')),
    productSearch:normalize(r[7].join(' '))
  }));
  const choices=new Set([...Object.keys(vendors),...rows.flatMap(r=>r.vendors)]);
  for(const key of [...choices].sort((a,b)=>vendorName(a).localeCompare(vendorName(b)))) {
    const option=node('option',vendorName(key));option.value=key;el('vendor').append(option);
  }
  const parameters=new URLSearchParams(location.search);
  const initialVendor=parameters.get('vendor');
  if(choices.has(initialVendor)) el('vendor').value=initialVendor;
  const day=parameters.get('day');
  if(/^\d{4}-\d{2}-\d{2}$/.test(day??'')) {
    el('since').value=day;
    el('until').value=day;
  }
  const severity=parameters.get('severity');
  if([...el('severity').options].some(option=>option.value===severity)) el('severity').value=severity;
  let page=0;
  const filterString=key=>el(key)?.value??'';
  const filters=['query','vendor','product','severity','kev','since','until','cvss-min','cvss-max','epss-min','epss-max'];
  function render() {
    const w=language();
    const query=normalize(filterString('query').trim());
    const product=normalize(filterString('product').trim());
    const vendor=filterString('vendor');
    const sev=filterString('severity');
    const k=filterString('kev');
    const since=filterString('since');
    const until=filterString('until');
    const sort=filterString('sort');
    const within=(value,min,max,scale=1)=>(!min&&!max)||(value!=null&&(!min||value*scale>=Number(min))&&(!max||value*scale<=Number(max)));
    const range=['cvss-min','cvss-max','epss-min','epss-max'].map(filterString);
    const active=filters.filter(key=>filterString(key).trim()).length;
    el('active').textContent=active;
    el('clear').disabled=active===0;
    const when=r=>kevOnly?r.kev.added:r.published;
    const filtered=rows.filter(r=>
      (!query||r.searchable.includes(query))&&(!vendor||r.vendors.includes(vendor))&&(!product||r.productSearch.includes(product))&&(!sev||r.severity===sev)&&
      (!k||Boolean(r.kev)===(k==='yes'))&&(!since||when(r)>=since)&&(!until||(when(r)&&when(r)<=until))&&
      within(r.cvss,range[0],range[1])&&within(r.epss,range[2],range[3],100));
    filtered.sort((a,b)=>(sort==='cvss'?(b.cvss??-1)-(a.cvss??-1):sort==='epss'?(b.epss??-1)-(a.epss??-1):sort==='id'?0:(when(b)??'').localeCompare(when(a)??''))||a.id.localeCompare(b.id));
    const pages=Math.max(1,Math.ceil(filtered.length/pageSize));
    page=Math.min(page,pages-1);
    el('status').textContent=filtered.length?filtered.length+' '+w.result:w.empty+' '+(document.documentElement.lang==='en'?'Try clearing filters or changing your search.':'Filtreleri temizlemeyi veya aramayı değiştirmeyi deneyin.');
    el('page').textContent=(page+1)+' / '+pages;
    el('prev').disabled=page===0;
    el('next').disabled=page+1>=pages;
    el('results').replaceChildren();
    if(!filtered.length)return;
    const headers=['CVE',w.vendor,w.severity,'CVSS','EPSS',kevOnly?w.added:w.published,...(kevOnly?[w.due,w.ransom,w.action]:['KEV'])];
    const table=node('table',null,kevOnly?'intel-table intel-kev-table':'intel-table');
    const headings=table.createTHead().insertRow();
    headers.forEach(value=>{const heading=node('th',value);heading.scope='col';headings.append(heading);});
    const body=table.createTBody();
    for(const r of filtered.slice(page*pageSize,(page+1)*pageSize)){
      const tr=body.insertRow();
      const names=r.vendors.slice(0,3).map(vendorName).join(', ');
      const values=[r.id,[names,...r.products.slice(0,2).map(p=>p.replaceAll('_',' '))].filter(Boolean).join(' · '),w[r.severity]??w.unknown,
        r.cvss,r.epss!=null?probabilityLabel(r.epss):null,when(r),...(kevOnly?[r.kev.due,r.kev.ransomware==='Known'?w.known:w.unknown,r.kev.action]:[r.kev?'KEV':w.noKev])];
      values.forEach((value,index)=>{
        const td=tr.insertCell();td.dataset.label=headers[index];
        if(index===0){const link=node('a',r.id);link.href='/security/cve/'+r.id+'/';td.append(link);}
        else if(index===1&&value){
          const label=node('span',value,'intel-vendor-cell');
          label.title=[...r.vendors,...r.products].join(' · ');
          if(r.primary){
            const brand=vendorArt(r.primary);
            const art=node('img',null,brand.official?'intel-brand-image':'');art.src='/portal/'+brand.file;art.alt='';art.width=34;art.height=24;
            if(brand.url){const link=node('a');link.href=brand.url;link.setAttribute('aria-label',vendorName(r.primary));link.append(art);label.prepend(link);}
            else label.prepend(art);
          }
          td.append(label);
        }
        else if(index===2)td.append(node('span',value,'intel-badge sev-'+(r.severity??'unknown').toLowerCase()));
        else if(kevOnly&&index===8&&value){
          const action=node('div',null,'intel-kev-action');
          if(value.length>92){
            const details=node('details');
            const label=document.documentElement.lang==='en'?'Show required action':'Gerekli eylemi göster';
            const preview=node('span',value.slice(0,92).replace(/\s+\S*$/u,'')+'…','intel-action-preview');
            preview.lang='en';preview.setAttribute('aria-hidden','true');
            const summary=node('summary',label);
            const full=node('p',value);full.lang='en';
            details.append(summary,full);action.append(preview,details);
          }else{
            const full=node('span',value);full.lang='en';action.append(full);
          }
          td.append(action);
        }
        else td.textContent=value||value===0?value:w.missing;
      });
    }
    el('results').append(table);
  }
  const change=()=>{page=0;render();};
  el('clear').addEventListener('click',()=>{
    for(const key of filters) if(el(key)) el(key).value='';
    if(initialVendor) history.replaceState(null,'',location.pathname);
    change();el('query').focus();
  });
  explorer.querySelectorAll('input').forEach(input=>input.addEventListener('input',change));
  explorer.querySelectorAll('select').forEach(input=>input.addEventListener('change',change));
  el('prev').addEventListener('click',()=>{page--;render();});
  el('next').addEventListener('click',()=>{page++;render();});
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
}
