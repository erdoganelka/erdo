import { mkdir, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { editorialBudget, generateValidated } from './automation/editorial-recovery.mjs';
import { reviewCandidates } from './review-turkish-candidates.mjs';

const key=process.env.GROQ_API_KEY;
if(process.argv[2]!=='--confirm-groq-free'||!key)throw Error('Explicit Free authorization and provider key required');
const now=Date.now();
if(!reviewCandidates.length||reviewCandidates.length>3||reviewCandidates.some(item=>{
  const delta=now-Date.parse(item.publishedAt);
  return !Number.isFinite(delta)||delta<0||delta>72*3600000;
})) throw Error('Pilot candidates must be dated within the current 72-hour window');
const directory=new URL('../.wrangler/phase039j/',import.meta.url);
await mkdir(directory,{recursive:true});
const file=new URL('pilot.json',directory);
const budget=editorialBudget(3,3);
const records=reviewCandidates.map(facts=>({facts,status:'not-run',drafts:[]}));
const document={budget,records};
await writeFile(file,JSON.stringify(document),{flag:'wx'});
let last=0;
const beforeRequest=async()=>{
  await delay(Math.max(0,last+16000-Date.now()));
  last=Date.now();
};
for(const [index,row] of records.entries()){
  const tokens=budget.groqTokens;
  try {
    const remaining=records.length-index-1;
    const allowCorrection=budget.generationLimit-budget.generationRequests>remaining+1 &&
      budget.validationLimit-budget.validationRequests>remaining+1;
    const result=await generateValidated(row.facts,key,budget,{beforeRequest,maxCorrections:allowCorrection?1:0,
      onDraft:draft=>{row.drafts.push(draft);}});
    row.status=result.reason==='pass'?'pass':result.reason==='editorial-budget'?'not-verified':'fail';
    row.reason=result.reason;
    row.findings=result.findings;
  }catch(err){
    const status=/^HTTP (\d{3})$/.exec(err.message)?.[1];
    row.status='fail';
    row.reason=status?'http-'+status:'provider-or-response-error';
    if(err.providerCode)row.providerCode=err.providerCode;
    if(['401','403','429'].includes(status))break;
  }finally{
    row.tokens=budget.groqTokens-tokens;
    await writeFile(file,JSON.stringify(document,null,2));
  }
}
console.log(JSON.stringify({budget,results:records.map(({facts,status,reason,tokens,providerCode})=>({id:facts.id,status,reason,tokens,providerCode}))}));
