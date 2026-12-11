import { draftBatch } from '../draft-news.mjs';
import { assessArticle, editorialIssue } from './editorial-quality.mjs';

const correctable = new Set(['bilingual-copy','bilingual-number-mismatch','article-structure','source-copy',
  'writing-incomplete','writing-unnatural','translation-mismatch']);

function failure(error, phase) {
  const message=error.message;
  if (message==='HTTP 429') return 'provider-quota';
  if (message==='timeout') return phase+'-provider-timeout';
  if (/^HTTP \d{3}$|^network response failed/.test(message)) return phase+'-provider-failure';
  if (error instanceof SyntaxError) return phase+'-invalid-model-json';
  if (/^(?:invalid|incomplete) editorial response/.test(message)) return phase+'-invalid-model-response';
  return phase+'-local-failure';
}

export async function generateValidated(item,key,budget,{generate=draftBatch,validate=assessArticle,check=editorialIssue}={}) {
  let correction;
  let reason='editorial-budget';
  const attempts=[];
  for (let attempt=0;attempt<2;attempt++) {
    if (budget.generationRequests>=3 || budget.validationRequests>=3 ||
        (attempt && budget.corrections>=1)) break;
    let phase='generation';
    try {
      budget.generationRequests++;
      if (attempt) budget.corrections++;
      const [draft]=await generate([item],{key,confirmedFree:true,fullArticle:true,correction,
        onUsage:tokens=>{budget.groqTokens+=tokens;}});
      reason=check(item,draft);
      if (!reason) {
        phase='validation';
        budget.validationRequests++;
        const verdict=await validate(item,draft,key);
        budget.groqTokens+=verdict.tokens;
        if (verdict.invalid) return {reason:'validation-invalid-model-response',failed:true,attempts};
        if (verdict.accepted) return {draft,attempts};
        reason=verdict.reasons.includes('contradicted') ? 'factual-error'
          : verdict.reasons.includes('supported') ? 'unsupported-claim'
          : verdict.reasons.includes('consistent') ? 'translation-mismatch'
          : verdict.reasons.includes('complete') ? 'writing-incomplete' : 'writing-unnatural';
      }
      attempts.push(reason);
      if (!correctable.has(reason)) break;
      correction={previous:draft,findings:reason};
    } catch (error) {
      return {reason:failure(error,phase),failed:true,attempts};
    }
  }
  return {reason,attempts};
}
