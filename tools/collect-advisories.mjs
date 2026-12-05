import { readFile, writeFile, rename } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { date } from './security-data.mjs';
import { deduplicate, microsoftRelease, redHatAdvisories, ubuntuAdvisories, updateSource } from './advisory-data.mjs';

const run=promisify(execFile);
const target=new URL('../content/advisory-snapshot.json',import.meta.url);
const cache=new URL('../.wrangler/phase052/',import.meta.url);
const cached=process.argv.includes('--cached');
const now=new Date();
const start=date(new Date(now-29*864e5).toISOString());
const today=date(now.toISOString());
const attempts={};
const msrcOrigin='https://api.msrc.microsoft.com/cvrf/v3.0';
const rhOrigin='https://access.redhat.com/hydra/rest/securitydata/csaf';
const kev=new Set(JSON.parse(await readFile(new URL('../content/security-snapshot.json',import.meta.url),'utf8')).records.filter(r=>r.kev).map(r=>r.id));

async function get(name,url,seconds=18,limit=4_000_000){
  if(cached) return JSON.parse(await readFile(new URL(name+'.json',cache),'utf8'));
  for(let attempt=1;attempt<=2;attempt++){
    attempts[name]=attempt;
    try{
      const {stdout}=await run('curl',['--fail','--silent','--show-error','--proto','=https','--max-time',String(seconds),'--connect-timeout','8','--max-filesize',String(limit),'-H','Accept: application/json',url],{encoding:'utf8',maxBuffer:limit,timeout:(seconds+4)*1000});
      return JSON.parse(stdout);
    }catch(error){
      if(attempt===2)throw error;
      await delay(2500);
    }
  }
}
const inWindow=record=>record.published>=start&&record.published<=today;
const collectedAt=now.toISOString();
const sources={
  async ubuntu(){
    const payload=await get('ubuntu','https://ubuntu.com/security/notices.json?limit=20');
    return {records:deduplicate(ubuntuAdvisories(payload,collectedAt).filter(inWindow)),releases:[],start,end:today};
  },
  async red_hat(){
    const index=await get('redhat',rhOrigin+'.json?after='+start+'&per_page=20');
    const id=index?.[0]?.RHSA;
    if(!/^RHSA-\d{4}:\d+$/.test(id))throw Error('No valid Red Hat index');
    const detail=await get('rh-detail',rhOrigin+'/'+id+'.json');
    return {records:deduplicate(redHatAdvisories(index,detail,collectedAt).filter(inWindow)),releases:[],start,end:today};
  },
  async microsoft(){
    const index=await get('msrc',msrcOrigin+'/updates');
    if(!Array.isArray(index.value))throw Error('Invalid MSRC index');
    const entries=index.value.filter(r=>/^[a-zA-Z0-9-]{1,24}$/.test(r.ID)&&date(r.InitialReleaseDate)<=today&&/Security Updates$/i.test(r.DocumentTitle)).sort((a,b)=>b.InitialReleaseDate.localeCompare(a.InitialReleaseDate));
    const monthly=entries.find(r=>/^20\d{2}-[A-Z][a-z]{2}$/.test(r.ID)&&!/(early|out.of.band)/i.test(r.DocumentTitle));
    if(!monthly)throw Error('Monthly Microsoft release is missing');
    const selected=[monthly,...entries.filter(r=>r.ID!==monthly.ID&&date(r.InitialReleaseDate)>=start&&/(early|out.of.band)/i.test(r.DocumentTitle)).slice(0,1)];
    const releases=[], records=[];
    for(const entry of selected){
      const document=await get(entry.ID,msrcOrigin+'/cvrf/'+entry.ID,32,32_000_000);
      const {release,rows}=microsoftRelease(document,entry,collectedAt);
      const ordered=deduplicate(rows).sort((a,b)=>Number(kev.has(b.cves[0]))-Number(kev.has(a.cves[0]))||Number(b.severity==='critical')-Number(a.severity==='critical')||a.id.localeCompare(b.id));
      const selectedRows=ordered.slice(0,35);
      releases.push({...release,publishedAdvisories:selectedRows.length});
      records.push(...selectedRows);
    }
    return {records:deduplicate(records),releases,start,end:today};
  }
};

let previous={sources:{}};
try{previous=JSON.parse(await readFile(target,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;}
const existing=Object.keys(sources).every(key=>previous.sources[key]?.updated&&!previous.sources[key].lastFailure&&now-Date.parse(previous.sources[key].updated)<6*3600e3);
if(existing&&!cached&&!process.argv.includes('--force')){
  console.log('Fresh advisory snapshot; 0 source requests.');
}else{
  const keys=Object.keys(sources);
  const outcomes=await Promise.allSettled(keys.map(key=>sources[key]()));
  const updated=Object.fromEntries(keys.map((key,i)=>[key,updateSource(previous.sources[key],outcomes[i],collectedAt)]));
  const failed=keys.filter(key=>updated[key].lastFailure);
  for(const key of failed)console.error(key,outcomes[keys.indexOf(key)].reason?.message??'No valid records');
  const pending=new URL(target.href+'.tmp');
  await writeFile(pending,JSON.stringify({sources:updated})+'\n');
  await rename(pending,target);
  console.log(JSON.stringify({attempts,counts:Object.fromEntries(keys.map(key=>[key,updated[key].records.length])),failed}));
  if(failed.length)process.exitCode=1;
}
