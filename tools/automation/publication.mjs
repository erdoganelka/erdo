import { canonicalUrl, fingerprint } from './state.mjs';

export function publicationPlan(baseline, drafts, previousFingerprint) {
  const ids = new Set(baseline.articles.map(item => item.id));
  const slugs = new Set(baseline.articles.map(item => item.slug));
  const urls = new Set(baseline.articles.map(item => canonicalUrl(item.sourceUrl)));
  const cves = new Set(baseline.articles.flatMap(item => item.cve ? [item.cve] : []));
  const approved = [];
  let invalid = 0;
  for (const draft of drafts) {
    if (draft.reviewStatus !== 'approved') continue;
    const item = draft.article;
    const facts = draft.sourceFacts;
    const sourceUrl = canonicalUrl(item?.sourceUrl);
    if (draft.origin === 'fixture' || item?.origin === 'fixture' ||
        !draft.reviewedBy || !Number.isFinite(Date.parse(draft.reviewedAt)) ||
        !facts || item?.status !== 'source-verified' || item.reviewStatus !== 'approved' ||
        !sourceUrl || sourceUrl !== canonicalUrl(facts.sourceUrl) ||
        !Number.isFinite(Date.parse(item.publishedAt)) ||
        !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug ?? '') ||
        !/^[a-z0-9-]+$/.test(item.id ?? '') || item.id !== facts.id ||
        (draft.format !== 'full-article' && item.title?.en !== facts.title?.en) ||
        (draft.format === 'full-article' && (!facts.title?.en || !facts.evidence ||
          !['tr','en'].every(lang => item.body?.[lang]?.length >= 3))) ||
        ['category','publishedAt','sourceName','cve','severity','exploited'].some(key =>
          fingerprint(item[key] ?? null) !== fingerprint(facts[key] ?? null)) ||
        !['tr','en'].every(lang => typeof item.title?.[lang] === 'string' && item.title[lang].trim() &&
          typeof item.summary?.[lang] === 'string' && item.summary[lang].trim() &&
          Array.isArray(item.body?.[lang]) && item.body[lang].length &&
          item.body[lang].every(part => typeof part === 'string' && part.trim())) ||
        item.body.tr.length !== item.body.en.length || ids.has(item.id) ||
        slugs.has(item.slug) || urls.has(sourceUrl) || (item.cve && cves.has(item.cve))) {
      invalid++;
      continue;
    }
    ids.add(item.id);
    slugs.add(item.slug);
    urls.add(sourceUrl);
    if (item.cve) cves.add(item.cve);
    approved.push(item);
  }
  approved.sort((a,b) => a.id.localeCompare(b.id));
  const hash = fingerprint(approved);
  return {
    eligibleProposals: approved.length, invalidApprovals: invalid,
    change: !approved.length || hash === previousFingerprint ? 'none' : 'review-required',
    fingerprint: hash, approved
  };
}
