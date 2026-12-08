import { attribution, normalize, validId } from './security-data.mjs';
import { advisoryUrl } from './advisory-data.mjs';

export function enrichFromAdvisories(records, data) {
  const evidence = new Map();
  for (const source of Object.values(data.sources)) for (const record of source.records) {
    if (!advisoryUrl(record.url) || !record.vendor) continue;
    for (const scope of record.scopes ?? []) {
      if (!scope.affected || !scope.product) continue;
      const candidates=String(scope.context??'').match(/\bCVE-\d{4}-\d{4,}\b/g)??[];
      const id=candidates.length===1 ? candidates[0] : candidates.length===0&&record.cves.length===1 ? record.cves[0] : null;
      if (!id || !record.cves.includes(id)) continue;
      const rows=evidence.get(id)??[];
      rows.push({vendor:record.vendor,product:scope.product,url:record.url});
      evidence.set(id,rows);
    }
  }
  return records.map(record=>{
    const {advisoryAttribution:previous,...base}=record;
    const matches=evidence.get(record.id);
    if (!matches || base.nvdRejected || base.kev?.vendor || attribution(base).products.length) return previous ? base : record;
    // Scope from an explicitly affected advisory product is independent of NVD's platform tree.
    const vendors=new Set(matches.map(row=>row.vendor));
    if (vendors.size!==1) return previous ? base : record;
    return {...base,advisoryAttribution:{vendor:matches[0].vendor,
      products:[...new Set(matches.map(row=>row.product))].sort(),references:[...new Set(matches.map(row=>row.url))].sort().slice(0,8)}};
  });
}

export function mergeSecurityDelta(previous, nvd, kev = null, scores = new Map()) {
  const records = new Map(previous.records.map(row => [row.id, row]));
  if (records.size !== previous.records.length) throw Error('Duplicate snapshot CVE');
  const latest = new Map();
  for (const {cve} of nvd) {
    if (!validId(cve?.id) || !Number.isFinite(Date.parse(cve.lastModified))) throw Error('Invalid NVD delta');
    if (!latest.has(cve.id) || Date.parse(cve.lastModified) > Date.parse(latest.get(cve.id).cve.lastModified)) {
      latest.set(cve.id, {cve});
    }
  }
  if (kev && (!kev.length || new Set(kev.map(row => row.cveID)).size !== kev.length ||
    kev.some(row => !validId(row.cveID)))) throw Error('Invalid KEV catalog');
  const fresh = new Map(normalize([...latest.values()], kev ?? [], new Map()).map(row => [row.id,row]));
  if (kev) {
    const listed = new Set(kev.map(row => row.cveID));
    for (const [id,row] of records) if (row.kev && !listed.has(id)) records.set(id, {...row,kev:null});
  }
  for (const [id,row] of fresh) {
    const old = records.get(id);
    if (latest.get(id)?.cve.vulnStatus === 'Rejected') continue;
    if (latest.has(id)) {
      const modifiedAt = latest.get(id).cve.lastModified;
      if (Date.parse(modifiedAt) < Date.parse(old?.nvdModifiedAt ?? old?.modified)) {
        if (kev) records.set(id, {...old,kev:row.kev});
        continue;
      }
      records.set(id, {...row,nvdModifiedAt:modifiedAt,kev:kev ? row.kev : old?.kev ?? null,epss:old?.epss ?? null,
        references:[...new Set([...row.references,...(old?.kev ? old.references : [])])].slice(0,12)});
    } else {
      const sourceFields=old?.published || old?.descriptionSource === 'NIST NVD'
        ? {} : {description:row.description,descriptionSource:row.descriptionSource};
      records.set(id, old ? {...old,...sourceFields,kev:row.kev,
        references:[...new Set([...old.references,...row.references])].slice(0,12)} : row);
    }
  }
  for (const [id,{cve}] of latest) {
    if (cve.vulnStatus !== 'Rejected' || !records.has(id)) continue;
    const old = records.get(id);
    const fallback = fresh.get(id);
    if (Date.parse(cve.lastModified) < Date.parse(old.nvdModifiedAt ?? old.modified)) continue;
    records.set(id,{...old,description:fallback?.description ?? '',descriptionSource:fallback?.descriptionSource ?? null,
      cvss:null,epss:old.epss,products:[],applicability:null,references:fallback?.references ?? [],
      kev:kev ? fallback?.kev ?? null : old.kev,nvdModifiedAt:cve.lastModified,nvdRejected:true});
  }
  for (const [id,score] of scores) {
    const row = records.get(id);
    if (row && (!row.epss || score.date >= row.epss.date)) records.set(id, {...row,epss:score});
  }
  return [...records.values()].sort((a,b)=>a.id.localeCompare(b.id));
}
