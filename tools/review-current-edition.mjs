import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { draftBatch } from './draft-news.mjs';
import { assessArticle, editorialIssue } from './automation/editorial-quality.mjs';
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
const report = { generationRequests:0, validationRequests:0, tokens:0, records:[] };
// Refuse a second run to preserve the owner-authorized total even after an interruption.
await writeFile(reportFile,JSON.stringify(report,null,2),{flag:'wx'});
const save = () => writeFile(reportFile,JSON.stringify(report,null,2));
const drafts = {};
const generated = {};
for (const facts of reviewSources) {
  const story = facts;
  const record = { id:story.id, generation:'started', validation:'not-run', tokens:0 };
  report.records.push(record);
  report.generationRequests++;
  await save();
  try {
    const [draft] = await draftBatch([facts],{key,confirmedFree:true,fullArticle:true,
      onUsage: tokens => { record.tokens += tokens; report.tokens += tokens; }});
    record.generation = 'pass';
    generated[story.id] = {title:{tr:draft.titleTr,en:draft.titleEn},
      summary:{tr:draft.summaryTr,en:draft.summaryEn},body:{tr:draft.bodyTr,en:draft.bodyEn}};
    await writeFile(new URL('groq-generated-copy.json',directory),JSON.stringify(generated,null,2));
    record.validation = editorialIssue(facts,draft) ?? 'started';
    if (record.validation === 'started') {
      report.validationRequests++;
      await save();
      const verdict = await assessArticle(facts,draft,key);
      record.tokens += verdict.tokens;
      report.tokens += verdict.tokens;
      record.validation = verdict.accepted ? 'pass' : 'rejected';
    }
    if (record.validation === 'pass') {
      drafts[story.id] = generated[story.id];
      await writeFile(new URL('groq-reviewed-copy.json',directory),JSON.stringify(drafts,null,2));
    }
  } catch (error) {
    const status = error.message.match(/^HTTP (\d{3})$/)?.[1];
    const reason = status ? 'http-' + status : 'provider-or-response-error';
    if (record.generation === 'started') record.generation = reason;
    else record.validation = reason;
    if (status === '401' || status === '403' || status === '429') {
      await save();
      break;
    }
  }
  await save();
}
console.log(await readFile(reportFile,'utf8'));
