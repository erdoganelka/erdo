import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { sources } from './news-sources.mjs';
import { normalize, validId, date } from './security-data.mjs';
import { mergeSecurityDelta } from './security-refresh.mjs';
import { downloader, nvdWindow } from './security-sources.mjs';

const exec = promisify(execFile);
const output = new URL('../content/security-snapshot.json', import.meta.url);
const now = new Date();
const start = new Date(now - 864e5);
const nvdSource = new URL(sources.find(source => source.id === 'nvd').url(now));
nvdSource.searchParams.set('pubStartDate',start.toISOString());
nvdSource.searchParams.set('resultsPerPage','2000');
const endpoints = {
  nvd: nvdSource.href,
  kev: sources.find(source => source.id === 'cisa').url
};
const attempts = {};
async function download(name, parse, url = endpoints[name]) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    attempts[name] = attempt;
    try {
      const {stdout} = await exec('curl', ['--fail','--silent','--show-error','--location','--proto','=https','--proto-redir','=https','--max-time','40','--connect-timeout','10','--max-filesize','20000000',url], {encoding:'buffer',maxBuffer:20_000_000,timeout:45_000});
      return parse(stdout);
    } catch (error) {
      if (attempt === 2) throw error;
      await delay(6500);
    }
  }
}
const json = bytes => JSON.parse(bytes.toString('utf8'));
const probability = value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
  Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 1;
const jobs = {
  nvd(bytes) {
    const data = json(bytes);
    if (!Number.isInteger(data.totalResults) || data.totalResults < 1 || data.totalResults !== data.vulnerabilities?.length || data.vulnerabilities.some(entry=>!validId(entry.cve?.id))) throw Error('NVD window missing or incomplete');
    return data.vulnerabilities;
  },
  kev(bytes) {
    const data = json(bytes);
    if (data.count < 1000 || !date(data.dateReleased) || data.count !== data.vulnerabilities?.length || new Set(data.vulnerabilities.map(item=>item.cveID)).size !== data.count || data.vulnerabilities.some(item=>!validId(item.cveID)||!date(item.dateAdded))) throw Error('Invalid or incomplete KEV catalog');
    return data;
  }
};
function latestKev(records,id) {
  return [...records].sort((a,b)=>b.dateAdded.localeCompare(a.dateAdded)||a[id].localeCompare(b[id])).slice(0,90).map(row=>row[id]);
}
async function enrichKev(ids) {
  const endpoint = new URL(nvdSource.origin+nvdSource.pathname);
  endpoint.searchParams.set('cveIds',ids.join(','));
  return download('nvd-kev',bytes=>{
    const rows=json(bytes).vulnerabilities;
    if(!Array.isArray(rows)||!rows.length||rows.some(row=>!ids.includes(row.cve?.id))) throw Error('Invalid NVD KEV enrichment');
    return rows;
  },endpoint.href);
}
async function enrich(nvd,kev) {
  const ids = [...new Set([...latestKev(kev.vulnerabilities,'cveID'),...nvd.map(entry=>entry.cve.id)])].slice(0,270);
  const scores = new Map();
  for(let offset=0;offset<ids.length;offset+=90){
    const batch=ids.slice(offset,offset+90);
    const endpoint=new URL('https://api.first.org/data/v1/epss');
    endpoint.searchParams.set('cve',batch.join(','));endpoint.searchParams.set('limit','100');
    const data=await download('epss-'+(offset/90+1),bytes=>{
      const result=json(bytes);
      if(!Array.isArray(result.data)||result.total!==result.data.length||result.data.some(row=>!batch.includes(row.cve)||!date(row.date)||!probability(row.epss)||!probability(row.percentile))) throw Error('Invalid EPSS response');
      return result.data;
    },endpoint.href);
    for(const row of data) scores.set(row.cve,{probability:Number(row.epss),percentile:Number(row.percentile),date:row.date});
  }
  if(!scores.size) throw Error('No EPSS scores returned');
  return {scores,requested:ids.length,day:[...scores.values()].map(item=>item.date).sort().at(-1)};
}
let previous;
try { previous = JSON.parse(await readFile(output,'utf8')); } catch(error){ if(error.code!=='ENOENT') throw error; }
const save = async snapshot => { const temp = new URL(output.href+'.tmp'); await writeFile(temp,JSON.stringify(snapshot)+'\n'); await rename(temp,output); };
if (process.argv.includes('--stage-incremental')) {
  if (!previous?.records.length) throw Error('A valid snapshot is required');
  const directory = new URL('../.wrangler/security-refresh/', import.meta.url);
  const staged = new URL('nvd-check.json',directory);
  let baseline = previous;
  try {
    const saved = JSON.parse(await readFile(staged,'utf8'));
    if (saved.baseUpdated === previous.updated) baseline = saved.snapshot;
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const checkpoint = Date.parse(baseline.sources.nvdCursor ?? baseline.sources.nvd);
  if (!Number.isFinite(checkpoint) || checkpoint >= now.getTime()) throw Error('Invalid NVD checkpoint');
  // Work through a long outage over bounded windows, with an overlap for boundary changes.
  const through = new Date(Math.min(now.getTime(),checkpoint+6*3600e3));
  const nvd=await nvdWindow(downloader(attempts),checkpoint,through.getTime());
  if(!nvd) throw Error('NVD window exceeds bounded page budget; checkpoint retained');
  const records = mergeSecurityDelta(baseline,nvd);
  const changed = JSON.stringify(records)!==JSON.stringify(baseline.records);
  const snapshot = {...baseline,records,sources:{...baseline.sources,nvdCursor:through.toISOString()}};
  await mkdir(directory,{recursive:true});
  const temporary = new URL('nvd-check-'+process.pid+'.tmp',directory);
  await writeFile(temporary,JSON.stringify({baseUpdated:previous.updated,changed,snapshot})+'\n',{flag:'wx'});
  await rename(temporary,staged);
  console.log(JSON.stringify({attempts,changed,through:through.toISOString(),raw:nvd.length,records:records.length}));
} else if (process.argv.includes('--enrich-kev')) {
  if (!previous?.records.length) throw Error('A valid snapshot is required');
  const ids=latestKev(previous.records.filter(r=>r.kev).map(r=>({id:r.id,dateAdded:r.kev.added})),'id');
  const entries=normalize(await enrichKev(ids),[],new Map());
  const supplements=new Map(entries.map(row=>[row.id,row]));
  const records=previous.records.map(row=>{
    const extra=supplements.get(row.id);
    if(!extra) return row;
    return {...extra,kev:row.kev,epss:row.epss,references:[...new Set([...extra.references,...row.references])].slice(0,12)};
  });
  await save({...previous,records,attempts:{...previous.attempts,...attempts},coverage:{...previous.coverage,nvdKev:entries.length},sources:{...previous.sources,nvdKev:now.toISOString()}});
  console.log(JSON.stringify({attempts,kevEnriched:entries.length,matched:records.filter(r=>r.cvss&&r.epss).length}));
} else if (!process.argv.includes('--force') && previous?.updated && now-Date.parse(previous.updated) < 6*3600e3 && !previous.lastFailure) {
  console.log('Fresh cached security snapshot; 0 source requests.');
} else {
  const keys = Object.keys(jobs);
  const results = await Promise.allSettled(keys.map(key=>download(key,jobs[key])));
  const failures = keys.filter((key,i)=>results[i].status==='rejected');
  for (const key of failures) console.error(key,results[keys.indexOf(key)].reason.message);
  const [nvd,kev] = results.map(result=>result.value);
  let epss;
  let nvdKev=[];
  if(!failures.length){
    const [scores,supplement]=await Promise.allSettled([enrich(nvd,kev),delay(6500).then(()=>enrichKev(latestKev(kev.vulnerabilities,'cveID')))]);
    if(scores.status==='fulfilled') epss=scores.value;
    else{failures.push('epss');console.error(scores.reason.message);}
    if(supplement.status==='fulfilled') nvdKev=supplement.value;
    else{failures.push('nvd-kev');console.error(supplement.reason.message);}
  }
  if(failures.length){
    if(previous) await save({...previous,lastFailure:{at:now.toISOString(),sources:failures}});
    console.error(JSON.stringify({attempts,retained:Boolean(previous),failures}));
    process.exitCode=1;
  } else {
    const records = normalize([...nvd,...nvdKev],kev.vulnerabilities,epss.scores);
    const updated = new Date().toISOString();
    const snapshot = {updated, coverage:{start:date(start.toISOString()),end:date(now.toISOString()),nvd:nvd.length,nvdKev:nvdKev.length,kev:kev.count,epss:epss.scores.size,epssRequested:epss.requested},
      sources:{nvd:updated,nvdKev:updated,kev:kev.dateReleased,epss:epss.day},attempts,records};
    await save(snapshot);
    console.log(JSON.stringify({attempts,updated,coverage:snapshot.coverage,records:records.length}));
  }
}
