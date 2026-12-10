import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { attribution, validId } from './security-data.mjs';
import { enrichFromAdvisories, mergeSecurityDelta } from './security-refresh.mjs';
import { catchUpNvd, day, downloader, epssScores, epssUrl, json, kevCatalog, kevUrl, nvdUrl, sixHours } from './security-sources.mjs';

const run=promisify(execFile);
const root=fileURLToPath(new URL('..',import.meta.url));
const stage=resolve('.wrangler',process.env.PORTAL_SECURITY_OUTPUT??'security-pilot');
if(!stage.startsWith(resolve('.wrangler')+sep)) throw Error('Expected ignored staging directory');
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const save=async (name,data)=>{
  const file=resolve(stage,name);
  await writeFile(file+'.'+process.pid+'.tmp',JSON.stringify(data)+'\n',{flag:'wx'});
  await rename(file+'.'+process.pid+'.tmp',file);
};
const hash = values => createHash('sha256').update(JSON.stringify(values)).digest('hex');
const accession = row => Boolean(row.kev?.product || attribution(row).products.length);
const counts = records => ({
  cves:records.length,kev:records.filter(r=>r.kev).length,
  epss:records.filter(r=>r.epss).length,
  unknownVendor:records.filter(r=>!attribution(r).primary).length,
  unknownProduct:records.filter(r=>!accession(r)).length,
  advisoryAttributed:records.filter(r=>r.advisoryAttribution).length
});
const valid = (rows, keep=[]) => {
  const ids=new Set(rows.map(r=>r.id));
  if(ids.size!==rows.length||rows.some(r=>!validId(r.id))||keep.some(r=>!ids.has(r.id))) throw Error('CVE identity regression');
};
const [published,advisoryPublished]=await Promise.all(['security','advisory'].map(name=>read(resolve(root,`content/${name}-snapshot.json`))));
const baselineHash=hash([published,advisoryPublished]);
let security=published, advisories=advisoryPublished;
try {
  const resume=await read(resolve(stage,'checkpoint.json'));
  if(resume.baselineHash===baselineHash && resume.publishedDataHash===hash([published.records,advisoryPublished.sources])) {
    security=resume.security;
    advisories=resume.advisories;
  }
} catch(error) { if(error.code!=='ENOENT') throw error; }
const seed=process.env.PORTAL_SECURITY_SEED;
if(seed) {
  const saved=await read(resolve(seed));
  if(saved.baseUpdated!==published.updated) throw Error('Seed base mismatch');
  valid(saved.snapshot.records,security.records);
  if (Date.parse(saved.snapshot.sources.nvdCursor)>Date.parse(security.sources.nvdCursor??security.sources.nvd)) security=saved.snapshot;
}
valid(security.records,published.records);
const initial=security;
const now=new Date();
const checkedAt=now.toISOString();
const attempts={}, errors=[];
let deltaRaw=0;
const get=downloader(attempts);
const checkpoints={...security.sources};
const previousRecords=new Map(initial.records.map(row=>[row.id,row]));
const attempted=async (name,fn)=>{
  try{return await fn();}
  catch{ errors.push(name); return null; }
};
const due=(stamp,interval)=>!(now-Date.parse(stamp)<interval);
const cursor=Date.parse(checkpoints.nvdCursor??checkpoints.nvd);
if(!Number.isFinite(cursor)||cursor>now.getTime()) throw Error('Invalid NVD checkpoint');
if(due(checkpoints.nvdChecked,sixHours)){
  checkpoints.nvdAttempted=checkedAt;
  const nvdGet=(...args)=>{
    if(Date.now()-now.getTime()>150_000) throw Error('NVD catch-up time budget exhausted');
    return get(...args);
  };
  const target=now.getTime()-10*60_000;
  const nvd=await catchUpNvd(nvdGet,cursor,target,rows=>{
    security={...security,records:mergeSecurityDelta(security,rows)};
  });
  if(nvd.failed) errors.push('nvd');
  if(nvd.cursor>cursor){
    deltaRaw=nvd.raw;
    checkpoints.nvdCursor=new Date(nvd.cursor).toISOString();
    checkpoints.nvdChecked=checkedAt;
    checkpoints.nvd=checkedAt;
  }
}
if(due(checkpoints.kevChecked,sixHours)){
  checkpoints.kevAttempted=checkedAt;
  const kev=await attempted('kev',async()=>{
    const catalog=await get('kev',kevUrl,kevCatalog);
    if(Date.parse(catalog.dateReleased)<Date.parse(checkpoints.kev) ||
      catalog.count<security.records.filter(row=>row.kev).length) throw Error('KEV catalog regression');
    return catalog;
  });
  if(kev){
    security={...security,records:mergeSecurityDelta(security,[],kev.vulnerabilities)};
    checkpoints.kev=kev.dateReleased;
    checkpoints.kevChecked=checkedAt;
  }
}
if(due(checkpoints.nvdEnrichmentChecked,day)){
  const available=security.records.filter(r=>!r.nvdRejected&&!r.kev?.vendor&&!r.applicability&&!r.nvdModifiedAt).map(r=>r.id);
  const ids=available.filter(id=>id>(checkpoints.nvdEnrichmentCursor??'')).slice(0,60);
  if(ids.length){
    const rows=await attempted('nvd-enrichment',async()=>{
      const endpoint=new URL(nvdUrl);
      endpoint.searchParams.set('cveIds',ids.join(','));
      const data=await get('nvd-enrichment',endpoint.href,json);
      if(!Array.isArray(data.vulnerabilities)||!data.vulnerabilities.length||data.totalResults!==data.vulnerabilities.length||
        data.vulnerabilities.some(row=>!ids.includes(row.cve?.id))) throw Error('Invalid enrichment response');
      return data.vulnerabilities;
    });
    if(rows){
      security={...security,records:mergeSecurityDelta(security,rows)};
      checkpoints.nvdEnrichmentCursor=ids.at(-1);
      checkpoints.nvdEnrichmentChecked=checkedAt;
    }
  }else{
    delete checkpoints.nvdEnrichmentCursor;
    checkpoints.nvdEnrichmentChecked=checkedAt;
  }
}
const expectedDay=new Date(now.getTime()-(now.getUTCHours()<14?day:0)).toISOString().slice(0,10);
let epss;
if((checkpoints.epss??'')<expectedDay){
  checkpoints.epssAttempted=checkedAt;
  epss=await attempted('epss',async()=>{
    const parser=bytes=>epssScores(bytes,new Set(security.records.map(row=>row.id)),expectedDay);
    const testFile=process.env.PORTAL_SECURITY_EPSS_FILE;
    return testFile ? parser(await readFile(testFile)) : await get('epss',epssUrl,parser,12_000_000,0);
  });
  if(epss){
    security={...security,records:mergeSecurityDelta(security,[],null,epss.scores)};
    checkpoints.epss=epss.day;
    checkpoints.epssChecked=checkedAt;
  }
}
await mkdir(stage,{recursive:true});
await save('security-snapshot.json',security);
await save('advisory-snapshot.json',advisories);
try {
  const {stdout}=await run(process.execPath,['tools/collect-advisories.mjs'],{cwd:root,
    env:{...process.env,PORTAL_SECURITY_STAGE:stage},timeout:195_000});
  console.log(stdout.trim());
} catch(error) {
  console.log(error.stdout?.trim()??'');
  errors.push('advisories');
}
advisories=await read(resolve(stage,'advisory-snapshot.json'));
const advisorySources=Object.keys(advisoryPublished.sources);
for(const name of advisorySources){
  const source=advisories.sources[name];
  if(!source?.records?.length||new Set(source.records.map(row=>row.id)).size!==source.records.length) throw Error('Invalid staged advisory source');
}
const records=enrichFromAdvisories(security.records,advisories);
valid(records,initial.records);
const fingerprint = sources=>hash(Object.values(sources).map(source=>[
  source.records.map(({collectedAt,...row})=>row),source.releases
]));
const recordsChanged=hash(records)!==hash(published.records);
const changed=recordsChanged||fingerprint(advisories.sources)!==fingerprint(advisoryPublished.sources);
const coverage={...security.coverage,kev:records.filter(r=>r.kev).length,
  ...(checkpoints.nvdCursor?{nvdMode:'incremental',nvdDeltaRaw:checkpoints.nvdChecked===checkedAt?deltaRaw:security.coverage.nvdDeltaRaw??null}:{}),
  epss:records.filter(r=>r.epss).length,
  epssRequested:epss?records.length:security.coverage.epssRequested,
  ...(epss ? {epssCurrent:epss.scores.size} : {})
};
const failedSecurity=errors.filter(name=>name!=='advisories');
security={...security,updated:recordsChanged?checkedAt:published.updated,lastAttempt:checkedAt,coverage,sources:checkpoints,records,
  lastFailure:failedSecurity.length?{at:checkedAt,sources:failedSecurity}:null};
const report={baselineHash,changed,attempts,errors,before:counts(initial.records),after:counts(records),
  published:counts(published.records),retained:initial.records.length,
  newCves:records.filter(row=>!previousRecords.has(row.id)).length,
  changedCves:records.filter(row=>previousRecords.has(row.id)&&hash(row)!==hash(previousRecords.get(row.id))).length,
  nvdDeltaRaw:deltaRaw,
  watermark:checkpoints.nvdCursor,epss:epss&&{date:epss.day,rows:epss.rows,matches:epss.scores.size},
  advisories:Object.fromEntries(Object.entries(advisories.sources).map(([name,source])=>[name,{
    count:source.records.length,patchEvidence:source.records.filter(row=>row.status==='available').length,
    releases:source.releases.map(release=>release.id),updated:source.updated
  }]))
};
await save('security-snapshot.json',security);
await save('advisory-snapshot.json',advisories);
await save('report.json',report);
// Keep no-change checkpoints off the content branch. Publication commits carry their own checkpoints.
if(!changed) await save('checkpoint.json',{baselineHash,publishedDataHash:hash([published.records,advisoryPublished.sources]),security,advisories});
console.log(JSON.stringify(report));
