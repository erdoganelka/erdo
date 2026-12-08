import { readFile, writeFile, rename } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { date } from './security-data.mjs';
import { deduplicate, microsoftRelease, redHatAdvisories, ubuntuAdvisories, updateSource } from './advisory-data.mjs';

const run=promisify(execFile);
const stage=process.env.PORTAL_SECURITY_STAGE;
const target=stage ? pathToFileURL(resolve(stage,'advisory-snapshot.json')) : new URL('../content/advisory-snapshot.json',import.meta.url);
const cache=new URL('../.wrangler/phase052/',import.meta.url);
const cached=process.argv.includes('--cached');
const now=new Date();
const start=date(new Date(now-29*864e5).toISOString());
const today=date(now.toISOString());
const attempts={};
const msrcOrigin='https://api.msrc.microsoft.com/cvrf/v3.0';
const rhOrigin='https://access.redhat.com/hydra/rest/securitydata/csaf';
const security=stage ? pathToFileURL(resolve(stage,'security-snapshot.json')) : new URL('../content/security-snapshot.json',import.meta.url);
const kev=new Set(JSON.parse(await readFile(security,'utf8')).records.filter(r=>r.kev).map(r=>r.id));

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
const keys=Object.keys(sources).filter(key=>{
  const prior=previous.sources[key];
  const check=stage ? prior?.checkedAt??prior?.updated : prior?.updated;
  return cached||process.argv.includes('--force')||!check||prior.lastFailure||
    now-Date.parse(check)>=(stage&&key==='microsoft'?24:6)*3600e3;
});
if(!keys.length){
  console.log('Fresh advisory snapshot; 0 source requests.');
}else{
  const outcomes=await Promise.allSettled(keys.map(key=>sources[key]()));
  const updated={...previous.sources};
  for(const [i,key] of keys.entries()){
    const old=previous.sources[key];
    const next=updateSource(old,outcomes[i],collectedAt);
    if(stage&&!next.lastFailure){
      const byId=new Map((old?.records??[]).map(row=>[row.id,row]));
      for(const row of next.records){
        const prior=byId.get(row.id);
        if(prior&&((prior.modified??prior.published)>(row.modified??row.published) ||
          (prior.scopes.length&& !row.scopes.length && (prior.modified??prior.published)===(row.modified??row.published)))) continue;
        byId.set(row.id,row);
      }
      next.records=deduplicate([...byId.values()]);
      const releases=new Map((old?.releases??[]).map(row=>[row.id,row]));
      for(const row of next.releases) if(!releases.has(row.id)||releases.get(row.id).modified<=row.modified) releases.set(row.id,row);
      next.releases=[...releases.values()].sort((a,b)=>b.published.localeCompare(a.published)||a.id.localeCompare(b.id));
      const meaningful = source => JSON.stringify([source?.records.map(({collectedAt,...row})=>row),source?.releases]);
      updated[key]=meaningful(next)===meaningful(old)?{...old,checkedAt:collectedAt,lastFailure:null}:{...next,checkedAt:collectedAt};
    }else updated[key]=next;
  }
  const failed=keys.filter(key=>updated[key].lastFailure);
  for(const key of failed)console.error(key,outcomes[keys.indexOf(key)].reason?.message??'No valid records');
  const pending=new URL(target.href+'.tmp');
  await writeFile(pending,JSON.stringify({sources:updated})+'\n');
  await rename(pending,target);
  console.log(JSON.stringify({attempts,counts:Object.fromEntries(keys.map(key=>[key,updated[key].records.length])),failed}));
  if(failed.length)process.exitCode=1;
}
