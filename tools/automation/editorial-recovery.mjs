import { draftBatch } from '../draft-news.mjs';
import { assessArticle, editorialFinding, editorialIssue } from './editorial-quality.mjs';

const deterministicFindings = {
  'repeated-summary':'Replace the opening paragraph with a news detail that adds information beyond the summary.',
  'bilingual-number-mismatch':'Include the same supported figures and dates in both languages.',
  'source-copy':'Write original prose without copying the source.',
  'bilingual-copy':'Write natural, equivalent but independently phrased copy in both languages.',
  'article-content':'Remove embedded links, markup and instruction-like text.',
  'article-structure':'Provide a title, a summary and three developed paragraphs in each language.'
};

export function editorialBudget(generationLimit = 3, validationLimit = 3) {
  return { generationLimit,validationLimit,generationRequests:0,validationRequests:0,corrections:0,groqTokens:0 };
}

export async function generateValidated(item, key, budget, {
  generate = draftBatch, validate = assessArticle, check = editorialIssue, onDraft = () => {}, beforeRequest = () => {},
  maxCorrections = Infinity
} = {}) {
  const canRun = () => budget.generationRequests < budget.generationLimit &&
    budget.validationRequests < budget.validationLimit;
  if (!canRun()) return {reason:'editorial-budget'};
  let previous;
  let findings;
  let reason;
  for (let attempt=0;attempt<2 && canRun();attempt++) {
    if (attempt && budget.corrections >= maxCorrections) break;
    await beforeRequest();
    budget.generationRequests++;
    if (attempt) budget.corrections++;
    const [draft] = await generate([item],{key,confirmedFree:true,fullArticle:true,
      correction:attempt ? {previous,findings} : undefined,
      onUsage: tokens=>{budget.groqTokens+=tokens;}});
    await onDraft(draft,attempt);
    reason = check(item,draft);
    if (reason) {
      findings = editorialFinding(item,draft,reason) ?? deterministicFindings[reason] ?? reason;
    } else {
      await beforeRequest();
      budget.validationRequests++;
      const verdict = await validate(item,draft,key);
      budget.groqTokens += verdict.tokens;
      if (verdict.accepted) return {draft,reason:'pass',corrected:attempt === 1};
      reason = 'factual-or-bilingual-review';
      findings = verdict.findings || 'Recheck claim grounding, matching meaning, completeness and natural wording against the supplied notes.';
    }
    previous = draft;
  }
  return {reason,findings};
}
