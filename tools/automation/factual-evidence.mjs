const words = value => String(value ?? '').normalize('NFKC').toLowerCase().match(/[\p{L}\d]+/gu) ?? [];
const spans = (tokens, size) => tokens.slice(0, Math.max(0,tokens.length-size+1)).map((_,i)=>tokens.slice(i,i+size).join(' '));

export function factualEvidence(item) {
  const sheet = item.factSheet ?? {};
  const references = item.references?.length ? item.references : [{name:item.sourceName,url:item.sourceUrl}];
  return {
    classification:item.editorialLabel ?? 'reported',
    references:references.map(({name,url})=>({name,url})),
    entities:sheet.entities ?? [],
    events:sheet.events ?? [{kind:'source-report', subject:item.sourceHeadline ?? item.title?.en}],
    dates:sheet.dates ?? [{kind:item.dateKind ?? 'published',value:item.publishedAt}],
    specifications:sheet.specifications ?? [],
    limits:sheet.limits ?? ['Any detail not stated by the references is unverified.'],
    observations:sheet.observations ?? String(item.evidence ?? '').split(/(?<=[.!?])\s+|\s*\|\s*/u).filter(Boolean).slice(0,6)
  };
}

// Keep source expression distinct from internally authored fact notes.
export function copiedExpression(item, sections) {
  const original = item.sourceExcerpts ?? [item.evidence];
  const referenceSpans = new Set(original.flatMap(excerpt=>spans(words(excerpt),12)));
  for (const section of sections) {
    const copied = spans(words(section),12).find(fragment=>referenceSpans.has(fragment));
    if (copied) return copied;
  }
  return null;
}

export function misboundDate(item, sections) {
  const hasExpiry = item.factSheet?.dates?.some(date=>date.kind === 'offer-expiry');
  if (!hasExpiry) return false;
  // Block an interval attached to message delivery when the recorded date is the offer expiry.
  return sections.some(section=>/\b(?:up to|until|through)\s+(?:[a-z]+\s+\d{1,2}|\d{1,2}\s+[a-z]+)[\s,\d]{0,9}[^.!?]{0,85}\b(?:received|sent|emailed|distributed)\b[^.!?]{0,30}\b(?:e-?mails?|messages?)\b/i.test(section) ||
    /\b(?:e-?mails?|messages?)\s+(?:were\s+)?(?:sent|distributed)\s+(?:up to|until|through)\b/i.test(section) ||
    /kadar[^.!?]{0,70}(?:e-posta|bildirim)[^.!?]{0,35}(?:gönderildi|gönderildiğini|gönderildiği)/iu.test(section));
}
