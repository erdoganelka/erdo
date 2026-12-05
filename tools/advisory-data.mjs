import { date, validId, vendorKey } from './security-data.mjs';

const plain = (value,limit=250) => typeof value === 'string' ? value.trim().slice(0,limit) : '';
const unique = values => [...new Set(values.filter(Boolean))];
const severityRanks=['low','moderate','important','critical'];
export const severity = value => ({low:'low',medium:'moderate',moderate:'moderate',high:'important',important:'important',critical:'critical'}[plain(value).toLowerCase()]??null);
const highest = values => values.filter(Boolean).sort((a,b)=>severityRanks.indexOf(b)-severityRanks.indexOf(a))[0]??null;
const officialHosts=new Set(['msrc.microsoft.com','support.microsoft.com','learn.microsoft.com','www.microsoft.com','catalog.update.microsoft.com','www.catalog.update.microsoft.com','ubuntu.com','access.redhat.com']);
export function advisoryUrl(value) {
  try {
    const url=new URL(value);
    if(url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&officialHosts.has(url.hostname)) return url.href;
  } catch {}
  return null;
}
export function updateReferences(values) {
  const refs=new Map();
  for(const value of values){
    const safe=advisoryUrl(value);
    if(!safe)continue;
    const url=new URL(safe);
    const kb=/^support\.microsoft\.com$/.test(url.hostname)?(/\/(?:help|kb)\/(\d+)(?:\/|$)/i.exec(url.pathname)?.[1]):
      /^(?:www\.)?catalog\.update\.microsoft\.com$/.test(url.hostname)?(/^KB(\d+)$/i.exec(url.searchParams.get('q')??'')?.[1]):null;
    const key=kb?'KB'+kb:safe;
    if(!refs.has(key)||kb&&url.hostname==='support.microsoft.com')refs.set(key,{url:safe,kb:kb?'KB'+kb:null});
  }
  return [...refs.values()];
}
export const patchStatus = evidence => evidence.includes('vendor_fix')?'available':evidence.includes('no_fix')?'no-fix':evidence.includes('mitigation_only')?'mitigation': 'unknown';
const base = (vendor,id,source,published,modified,title,url,cves,collectedAt) => ({
  vendor:vendorKey(vendor),id,source,published:date(published),modified:date(modified),title:plain(title),
  url:advisoryUrl(url),cves:unique(cves.filter(validId)).sort(),collectedAt
});
const scoped = (product,context,affected,fixed,references=[],mitigation=null) => ({product,context,affected,fixed,references,mitigation});
export function deduplicate(records) {
  const items=new Map();
  for(const row of records) {
    const key=row.vendor+':'+row.id;
    const prev=items.get(key);
    if(!prev||(row.modified??row.published)>(prev.modified??prev.published))items.set(key,row);
  }
  return [...items.values()].sort((a,b)=>b.published.localeCompare(a.published)||a.id.localeCompare(b.id));
}

export function ubuntuAdvisories(payload,collectedAt) {
  if(!Array.isArray(payload?.notices)||!payload.notices.length||payload.notices.some(item=>!/^USN-\d+-\d+$/.test(item.id)||!date(item.published)||!item.title))throw Error('Invalid Ubuntu notices');
  return payload.notices.filter(item=>item.is_hidden===false).map(item=>{
    const scopes=Object.entries(item.release_packages??{}).flatMap(([release,packages])=>packages
      .filter(pkg=>pkg.is_source===false&&pkg.is_visible===true&&pkg.name&&pkg.version)
      .map(pkg=>scoped(plain(pkg.name),[plain(release),plain(pkg.pocket)].filter(Boolean).join(' · '),null,plain(pkg.version))));
    return {...base('ubuntu',item.id,'Canonical USN',item.published,null,item.title,'https://ubuntu.com/security/notices/'+item.id,item.cves_ids??item.cves?.map(cve=>cve.id)??[],collectedAt),
      severity:null,scopes,status:patchStatus(scopes.length?['vendor_fix']:[]),description:plain(item.summary,250)||null,instructions:plain(item.instructions,360)||null};
  });
}

export function redHatAdvisories(index,detail,collectedAt) {
  if(!Array.isArray(index)||!index.length||index.some(item=>!/^RHSA-\d{4}:\d+$/.test(item.RHSA)||!date(item.released_on)))throw Error('Invalid Red Hat index');
  if(detail?.document?.tracking?.id!==index[0].RHSA||!Array.isArray(detail.vulnerabilities))throw Error('Red Hat document/index mismatch');
  return index.map((item,i)=>{
    const doc=i===0?detail:null;
    const rows=[];
    const evidence=[];
    for(const vuln of doc?.vulnerabilities??[]) {
      const state=vuln.product_status??{};
      evidence.push(...(vuln.remediations??[]).flatMap(r=>({vendor_fix:['vendor_fix'],none_available:['no_fix'],workaround:['mitigation_only'],mitigation:['mitigation_only']}[r.category]??[])));
      for(const [category,products] of [['fixed',state.fixed],['affected',state.known_affected]]) for(const identifier of unique(products??[])){
        const split=identifier.indexOf(':');
        const relevant=(vuln.remediations??[]).filter(remedy=>remedy.product_ids?.includes(identifier));
        const refs=unique(relevant.map(remedy=>advisoryUrl(remedy.url)));
        const mitigation=relevant.some(remedy=>['workaround','mitigation'].includes(remedy.category))?'documented':null;
        rows.push(scoped(split<0?identifier:identifier.slice(split+1),[validId(vuln.cve)?vuln.cve:'',split<0?'':identifier.slice(0,split)].filter(Boolean).join(' · '),category==='affected'?identifier:null,category==='fixed'?identifier:null,refs,mitigation));
      }
    }
    const artifacts=unique(item.released_packages??[]);
    if(!doc)for(const artifact of artifacts.slice(0,40))rows.push(scoped(plain(artifact),null,null,plain(artifact)));
    if(artifacts.length||rows.some(row=>row.fixed))evidence.push('vendor_fix');
    return {...base('red_hat',item.RHSA,'Red Hat CSAF',item.released_on,doc?.document.tracking.current_release_date,doc?.document.title??item.RHSA,'https://access.redhat.com/errata/'+item.RHSA,item.CVEs??[],collectedAt),
      severity:severity(item.severity),scopes:rows.slice(0,160),scopeTotal:doc?rows.length:artifacts.length,status:patchStatus(evidence),instructions:null};
  });
}

export function microsoftRelease(doc,entry,collectedAt) {
  const id=entry.ID;
  const tracking=doc?.DocumentTracking;
  if(!/^[A-Za-z0-9-]+$/.test(id)||!date(tracking?.InitialReleaseDate)||!Array.isArray(doc.Vulnerability)||!doc.Vulnerability.length)throw Error('Invalid Microsoft CVRF document');
  const productNames=new Map((doc.ProductTree?.FullProductName??[]).map(p=>[p.ProductID,plain(p.Value)]));
  const title=plain(doc.DocumentTitle?.Value??entry.DocumentTitle);
  const monthly=/^20\d{2}-[A-Z][a-z]{2}$/.test(id)&&/Security Updates$/i.test(title)&&!/(early|out.of.band)/i.test(title);
  const rows=[];
  const dates=new Set();
  const affectedIds=new Set();
  for(const vulnerability of doc.Vulnerability.filter(entry=>validId(entry.CVE))) {
    const cve=vulnerability.CVE;
    if(vulnerability.ReleaseDateSpecified===true&&date(vulnerability.ReleaseDate))dates.add(cve);
    const remediation=vulnerability.Remediations??[];
    const fixes=remediation.filter(r=>r.Type===2);
    const mitigations=remediation.filter(r=>r.Type===0||r.Type===1);
    const affected=unique((vulnerability.ProductStatuses??[]).filter(p=>p.Type===3).flatMap(p=>p.ProductID??[]));
    affected.forEach(product=>affectedIds.add(product));
    const scopedProducts=unique([...affected,...remediation.flatMap(fix=>fix.ProductID??[])]);
    const scopes=scopedProducts.map(product=>{
      const matching=fixes.filter(r=>r.ProductID?.includes(product));
      const refs=unique(remediation.filter(r=>r.ProductID?.includes(product)).map(r=>advisoryUrl(r.URL)));
      return scoped(productNames.get(product)||product,'MSRC '+product,affected.includes(product)?productNames.get(product)||product:null,unique(matching.map(r=>plain(r.FixedBuild))).join(' / ')||null,refs,mitigations.some(r=>r.ProductID?.includes(product))?'documented':null);
    });
    const severityValues=(vulnerability.Threats??[]).filter(r=>r.Type===3).map(r=>severity(r.Description?.Value));
    rows.push({...base('microsoft',id+'-'+cve,'Microsoft MSRC CVRF',tracking.InitialReleaseDate,tracking.CurrentReleaseDate,vulnerability.Title?.Value||cve,'https://msrc.microsoft.com/update-guide/vulnerability/'+cve,[cve],collectedAt),
      severity:highest(severityValues),scopes,status:patchStatus(fixes.length?['vendor_fix']:mitigations.length?['mitigation_only']:[]),instructions:null,release:id});
  }
  if(!rows.length)throw Error('Microsoft release has no CVE records');
  const rollup=new Map();
  for(const row of rows)rollup.set(row.cves[0],highest([rollup.get(row.cves[0]),row.severity]));
  const distribution={critical:0,important:0,moderate:0,low:0,unknown:0};
  for(const level of rollup.values())distribution[level??'unknown']++;
  return {rows,release:{id,title,monthly,published:date(tracking.InitialReleaseDate),modified:date(tracking.CurrentReleaseDate),url:'https://msrc.microsoft.com/update-guide/releaseNote/'+id,
    cves:[...rollup.keys()].sort(),critical:distribution.critical,high:distribution.important,distribution,datedCves:dates.size,affectedProductIds:affectedIds.size,
    products:unique(rows.flatMap(r=>r.scopes.filter(s=>s.affected).map(s=>s.product))).sort(),references:updateReferences(rows.flatMap(r=>r.scopes.flatMap(s=>s.references))).slice(0,6).map(ref=>ref.url)}};
}

export function updateSource(previous,result,attemptedAt) {
  if(result.status==='fulfilled'&&result.value.records.length) return {...result.value,updated:attemptedAt,lastFailure:null};
  return previous?{...previous,lastFailure:attemptedAt}:{records:[],releases:[],updated:null,lastFailure:attemptedAt};
}
