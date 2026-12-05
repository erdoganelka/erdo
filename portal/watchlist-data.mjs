export const watchStorageKey = 'portal-security-watchlist-v1';
export const maxProducts = 50;
export const maxStatuses = 1000;
export const maxImportBytes = 128 * 1024;
export const watchStatuses = ['todo','reviewing','planned','updated','not-applicable'];
const severityRank = {CRITICAL:4,HIGH:3,MEDIUM:2,LOW:1,NONE:0,critical:4,important:3,moderate:2,low:1};
const vendorPattern = /^[a-z0-9_]{1,120}$/;
const recordPattern = /^(?:cve:CVE-\d{4}-\d{4,}|advisory:[a-z0-9_]+:[A-Za-z0-9:-]+)$/;
const clean = (value,limit) => typeof value==='string'&&value.length<=limit&&!/[\u0000-\u001f\u007f]/u.test(value);
const object = value => value!==null&&typeof value==='object'&&!Array.isArray(value);
export const productText = value => value.normalize('NFKC').replace(/_/g,' ').trim().replace(/\s+/g,' ').toLowerCase();
export const productKey = (vendor,product) => JSON.stringify([vendor,productText(product)]);
export const emptyWatchlist = () => ({schemaVersion:1,products:[],statuses:{}});

export function validateWatchlist(value){
  if(!object(value)||value.schemaVersion!==1||!Array.isArray(value.products)||value.products.length>maxProducts||!object(value.statuses)) return null;
  const products=[];
  const keys=new Set();
  for(const item of value.products){
    if(!object(item)||typeof item.vendor!=='string'||!vendorPattern.test(item.vendor)||!clean(item.product,260)||!productText(item.product)||!clean(item.version,80)) return null;
    const key=productKey(item.vendor,item.product);
    if(keys.has(key))return null;
    keys.add(key);
    products.push({vendor:item.vendor,product:item.product.trim(),version:item.version.trim()});
  }
  const entries=Object.entries(value.statuses);
  if(entries.length>maxStatuses||entries.some(([key,status])=>key.length>240||!recordPattern.test(key)||!watchStatuses.includes(status)))return null;
  return {schemaVersion:1,products,statuses:Object.fromEntries(entries)};
}

export function buildWatchCatalog(cveData,advisories){
  const catalog=new Map();
  const cves=new Map();
  const advisoryByKey=new Map();
  const vendorNames=Object.assign(Object.create(null),cveData.vendors);
  function entry(vendor,product){
    if(!vendorPattern.test(vendor??'')||!clean(product,260)||!productText(product))return null;
    const key=productKey(vendor,product);
    if(!catalog.has(key))catalog.set(key,{key,vendor,product:product.replaceAll('_',' '),cves:new Set(),advisories:new Set()});
    return catalog.get(key);
  }
  for(const row of cveData.records){
    const [id,published,,score,severity,epss,vendors,products,kev,,exact]=row;
    const date=published??null;
    cves.set(id,{key:'cve:'+id,id,title:id,href:'/security/cve/'+id+'/',date,kevDate:kev?.added??null,severity,score,epss,kev:Boolean(kev)});
    const pairs=vendors.length===1?products.map(product=>[vendors[0],product]):(exact??[]).map(([v,p])=>[vendors[v],products[p]]);
    for(const [vendor,product] of pairs)entry(vendor,product)?.cves.add(id);
  }
  for(const row of advisories){
    if(!row.vendor||!row.id)continue;
    const key='advisory:'+row.vendor+':'+row.id;
    vendorNames[row.vendor]=row.vendorName;
    advisoryByKey.set(key,{key,id:row.id,title:row.title,href:row.href,officialUrl:row.officialUrl,date:row.published,severity:row.severity,status:row.status,kev:row.kev,cves:row.cves});
    for(const [productIndex,...linkedCveIndexes] of row.watch??[]){
      const product=entry(row.vendor,row.products[productIndex]);
      if(!product)continue;
      product.advisories.add(key);
      for(const index of linkedCveIndexes){
        const id=row.cves[index];
        if(cves.has(id)) product.cves.add(id);
      }
    }
  }
  return {catalog,cves,advisories:advisoryByKey,vendorNames};
}

export function summarizeWatchlist(catalog,state){
  const matchedCves=new Set();
  const matchedAdvisories=new Set();
  const products=state.products.map(item=>{
    const match=catalog.catalog.get(productKey(item.vendor,item.product));
    if(match){
      match.cves.forEach(id=>matchedCves.add(id));
      match.advisories.forEach(id=>matchedAdvisories.add(id));
    }
    return {...item,matched:Boolean(match),cves:match?.cves.size??0,advisories:match?.advisories.size??0};
  });
  const cves=[...matchedCves].map(id=>catalog.cves.get(id));
  const advisories=[...matchedAdvisories].map(id=>catalog.advisories.get(id));
  const elevated=row=>row.epss!=null&&row.epss>=.1;
  const priority=cves.filter(row=>row.kev||row.severity==='CRITICAL'||elevated(row))
    .sort((a,b)=>Number(b.kev)-Number(a.kev)||(severityRank[b.severity]??-1)-(severityRank[a.severity]??-1)||(b.epss??-1)-(a.epss??-1)||a.id.localeCompare(b.id));
  const recent=[...cves,...advisories].filter(row=>row.date).sort((a,b)=>b.date.localeCompare(a.date)||a.key.localeCompare(b.key));
  return {products,cves,advisories,priority,recent,counts:{
    products:products.length,cves:cves.length,critical:cves.filter(r=>r.severity==='CRITICAL').length,high:cves.filter(r=>r.severity==='HIGH').length,
    kev:cves.filter(r=>r.kev).length,unknownSeverity:cves.filter(r=>!r.severity).length,elevated:cves.filter(elevated).length,missingEpss:cves.filter(r=>r.epss==null).length,available:advisories.filter(r=>r.status==='available').length,
    unknown:advisories.filter(r=>r.status==='unknown').length
  }};
}

export function filterWatchRecords(rows,statuses,query,status){
  const text=productText(query);
  return rows.filter(row=>{
    const mark=statuses[row.key]??'unmarked';
    return (!status||mark===status)&&(!text||productText([row.id,row.title,...(row.cves??[])].join(' ')).includes(text));
  });
}
