import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { editorialBudget, generateValidated } from './automation/editorial-recovery.mjs';
import { reviewSources } from './review-current-sources.mjs';

const directory = new URL('../.wrangler/phase039d/',import.meta.url);
const reportFile = new URL('groq-verification.json',directory);
const key = process.env.GROQ_API_KEY;
if (process.argv[2] !== '--confirm-groq-free' || !key) throw new Error('Local Groq Free key and explicit flag required.');
const now = Date.now();
const candidates = reviewSources.filter(item=>['mobile','ev'].includes(item.category));
if (candidates.length !== 2 || candidates.some(item=>!Number.isFinite(Date.parse(item.publishedAt)) || Date.parse(item.publishedAt)>now)) {
  throw new Error('Expected two review candidates with valid source dates.');
}
await mkdir(directory,{recursive:true});
const budget = editorialBudget(3,3);
const report = { generationRequests:0, validationRequests:0, corrections:0, tokens:0, records:[] };
// Refuse a second run to preserve the owner-authorized total even after an interruption.
await writeFile(reportFile,JSON.stringify(report,null,2),{flag:'wx'});
const save = () => {
  Object.assign(report,{generationRequests:budget.generationRequests,validationRequests:budget.validationRequests,
    corrections:budget.corrections,tokens:budget.groqTokens});
  return writeFile(reportFile,JSON.stringify(report,null,2));
};
const drafts = {};
const generated = {};
let lastRequestAt=0;
const beforeRequest=async()=>{
  await delay(Math.max(0,lastRequestAt+16000-Date.now()));
  lastRequestAt=Date.now();
};
for (const facts of candidates) {
  const record = { id:facts.id, generation:'not-run', validation:'not-run', tokens:0,
    evidenceMode:now-Date.parse(facts.publishedAt)>72*3600000 ? 'historical-regression' : 'current-review-only' };
  report.records.push(record);
  const before = budget.groqTokens;
  try {
    const result = await generateValidated(facts,key,budget,{beforeRequest,maxCorrections:1,onDraft:async (draft,attempt)=>{
      record.generation = 'pass';
      record.correction = attempt === 1;
      generated[facts.id] = {title:{tr:draft.titleTr,en:draft.titleEn},
        summary:{tr:draft.summaryTr,en:draft.summaryEn},body:{tr:draft.bodyTr,en:draft.bodyEn}};
      await writeFile(new URL('groq-generated-copy.json',directory),JSON.stringify(generated,null,2));
    }});
    record.validation = result.reason;
    record.findings = result.findings;
    if (result.draft) {
      drafts[facts.id] = generated[facts.id];
      await writeFile(new URL('groq-reviewed-copy.json',directory),JSON.stringify(drafts,null,2));
    }
  } catch (error) {
    const status = error.message.match(/^HTTP (\d{3})$/)?.[1];
    const reason = status ? 'http-' + status : 'provider-or-response-error';
    if (record.generation === 'not-run') record.generation = reason;
    else record.validation = reason;
    if (status === '401' || status === '403' || status === '429') {
      break;
    }
  } finally {
    record.tokens = budget.groqTokens - before;
    await save();
  }
}
console.log(await readFile(reportFile,'utf8'));
