import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { editorialBudget, generateValidated } from './automation/editorial-recovery.mjs';
import { reviewSources } from './review-current-sources.mjs';

const directory = new URL('../.wrangler/phase039d/',import.meta.url);
const reportFile = new URL('groq-verification.json',directory);
const key = process.env.GROQ_API_KEY;
if (process.argv[2] !== '--confirm-groq-free' || !key) throw new Error('Local Groq Free key and explicit flag required.');
const now = Date.now();
if (reviewSources.length !== 4 || reviewSources.some(item => {
  const age = now - Date.parse(item.publishedAt);
  return !Number.isFinite(age) || age < 0 || age > 72 * 3600000;
})) throw new Error('Expected four current review sources within the 72-hour window.');
await mkdir(directory,{recursive:true});
const budget = editorialBudget(4,4);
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
for (const facts of reviewSources) {
  const record = { id:facts.id, generation:'not-run', validation:'not-run', tokens:0 };
  report.records.push(record);
  const before = budget.groqTokens;
  try {
    const result = await generateValidated(facts,key,budget,{beforeRequest,onDraft:async (draft,attempt)=>{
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
