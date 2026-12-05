import { vendorArt } from './security-brands.mjs';

const fold = value => value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
export function filterAdvisories(records,{query='',vendor='',severity='',patch='',start='',end='',kev=false}={}){
  const text=fold(query.trim());
  return records.filter(record=>
    (!vendor||record.vendor===vendor)&&(!severity||record.severity===severity)&&(!patch||record.status===patch)&&
    (!start||record.published>=start)&&(!end||record.published<=end)&&(!kev||record.kev)&&
    (!text||fold([record.id,record.title,record.vendorName,...record.products,...record.cves].join(' ')).includes(text)));
}

const view=globalThis.document?.querySelector('[data-advisory-explorer]');
if(view) void initialize(view);

for(const panel of globalThis.document?.querySelectorAll('[data-release-products]')??[]){
  const input=panel.querySelector('input');
  const families=[...panel.querySelectorAll('[data-product-family]')];
  let previous=null;
  input.addEventListener('input',()=>{
    const query=fold(input.value.trim());
    if(query&&!previous)previous=families.map(family=>family.open);
    let found=false;
    for(const [index,family] of families.entries()){
      let matches=false;
      for(const item of family.querySelectorAll('li')){
        item.hidden=!fold(item.textContent).includes(query);
        matches||=!item.hidden;
      }
      family.hidden=!matches;
      if(query)family.open=matches;
      else if(previous)family.open=previous[index];
      found||=matches;
    }
    if(!query)previous=null;
    panel.querySelector('[data-products-empty]').hidden=found;
  });
}

async function initialize(view){
  const el=id=>document.getElementById('advisory-'+id);
  const english=()=>document.documentElement.lang==='en';
  const t=(tr,en)=>english()?en:tr;
  const patchView=view.dataset.advisoryExplorer==='patches';
  const inputs=['query','vendor','severity','patch','start','end'];
  let page=0;
  const pageSize=15;
  const rows=el('rows');
  const result=el('result');
  result.textContent=t('Duyurular yükleniyor…','Loading advisories…');
  let records;
  try{
    const response=await fetch('/security/advisories/data.json');
    if(!response.ok) throw Error('Advisory snapshot unavailable');
    records=await response.json();
  }catch{
    result.textContent=t('Yerel duyuru verisi yüklenemedi.','Unable to load local advisories.');
    return;
  }
  const preset=new URLSearchParams(location.search).get('vendor');
  if([...el('vendor').options].some(option=>option.value===preset))el('vendor').value=preset;
  if(patchView)el('patch').value='available';
  const selected=(id,value)=>[...el(id).options].find(option=>option.value===value)?.textContent??value;
  const text=(tag,label,className)=>{const node=document.createElement(tag);node.textContent=label;if(className)node.className=className;return node;};
  function render(){
    const filters=Object.fromEntries(inputs.map(key=>[key,el(key).value]));
    const matches=filterAdvisories(records,{...filters,kev:el('kev').checked});
    const pages=Math.max(1,Math.ceil(matches.length/pageSize));
    page=Math.min(page,pages-1);
    result.textContent=matches.length?matches.length+' '+t('duyuru','advisories'):t('Filtrelere uyan duyuru yok.','No advisories match the filters.');
    el('page').textContent=(page+1)+' / '+pages;
    el('prev').disabled=page===0;
    el('next').disabled=page+1>=pages;
    const list=document.createElement('ul');
    list.className='intel-advisory-results';
    for(const row of matches.slice(page*pageSize,(page+1)*pageSize)){
      const li=document.createElement('li');
      const anchor=text('a',row.title);anchor.href=row.href;anchor.lang='en';
      const art=vendorArt(row.vendor);
      const logo=text('img','','intel-advisory-art'+(art.official?' intel-brand-image':''));
      logo.src='/portal/'+art.file;logo.alt='';logo.width=44;logo.height=32;
      const meta=text('p',[row.vendorName,row.id,row.published].join(' · '),'intel-muted intel-advisory-meta');
      if(row.source)meta.append(text('span',row.source,'intel-advisory-source'));
      const badgeClass={critical:'critical',important:'high',moderate:'medium',low:'low',unknown:'unknown'}[row.severity];
      const badges=text('div','','intel-summary');
      badges.append(text('span',selected('severity',row.severity),'intel-badge sev-'+badgeClass),text('span',selected('patch',row.status),'intel-badge intel-patch-'+row.status));
      if(row.kev)badges.append(text('span','KEV','intel-badge sev-critical'));
      li.append(logo,meta,anchor,badges);
      if(row.cves.length)li.append(text('p',row.cves.slice(0,4).join(' · ')+(row.cves.length>4?' +'+(row.cves.length-4):''),'intel-muted'));
      if(patchView&&row.scope){
        const scope=row.scope;
        const info=document.createElement('dl');info.className='intel-patch-scope';
        for(const [label,value] of [[t('Ürün / kapsam','Product / scope'),[scope.product,scope.context].filter(Boolean).join(' · ')],[t('Etkilenen','Affected'),scope.affected],[t('Düzeltilen','Fixed'),scope.fixed]]){
          const pair=document.createElement('div');pair.append(text('dt',label),text('dd',value??t('Bilinmiyor','Unknown')));info.append(pair);
        }
        li.append(info);
      }
      list.append(li);
    }
    rows.replaceChildren(list);
  }
  for(const id of [...inputs,'kev'])el(id).addEventListener(id==='query'?'input':'change',()=>{page=0;render();});
  el('clear').addEventListener('click',()=>{
    for(const id of inputs)el(id).value='';
    if(patchView)el('patch').value='available';
    el('kev').checked=false;page=0;render();el('query').focus();
  });
  el('prev').addEventListener('click',()=>{page--;render();result.focus();});
  el('next').addEventListener('click',()=>{page++;render();result.focus();});
  result.tabIndex=-1;
  new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
}
