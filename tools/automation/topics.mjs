import { canonicalUrl } from './state.mjs';

export const topicCategories = {
  mobile: ['Mobil ve Tüketici', 'Mobile & Consumer'],
  consumer: ['Tüketici Elektroniği', 'Consumer Electronics'],
  ev: ['Elektrikli Araçlar', 'Electric Vehicles'],
  gaming: ['Oyun', 'Gaming'],
  hardware: ['Donanım', 'Hardware'],
  software: ['Yazılım ve İnternet', 'Software & Internet'],
  science: ['Bilim ve Uzay', 'Science & Space']
};

export const editorialLabels = {
  confirmed: ['Resmî duyuru', 'Confirmed announcement'],
  reported: ['Bildirilen gelişme', 'Reported development'],
  leak: ['Sızıntı iddiası', 'Reported leak'],
  rumor: ['Söylenti', 'Rumor'],
  analysis: ['Analiz', 'Analysis']
};

const categorySignals = {
  ev: /\b(ev|electric vehicle|electric car|tesla|byd|elektrikli araç)\b/i,
  gaming: /\b(playstation|xbox|steam|gaming|game console|oyun)\b/i,
  hardware: /\b(gpu|cpu|geforce|radeon|ryzen|graphics card|donanım)\b/i,
  consumer: /\b(headphones|earbuds|soundbar|smart tv|television|oled tv|consumer electronics|kulaklık|televizyon)\b/i,
  mobile: /\b(iphone|ipad|android|samsung galaxy|smartphone|pixel \d|akıllı telefon)\b/i,
  ai: /\b(ai|openai|anthropic|gemini|llm|yapay zekâ|yapay zeka)\b/i,
  security: /\b(cve-|malware|cybersecurity|vulnerability|siber güvenlik)/i,
  science: /\b(nasa|space|robotics|robotik|uzay|bilim)\b/i
};

export function topicCategory(title, fallback) {
  return Object.entries(categorySignals).find(([, signal]) => signal.test(title))?.[0] ?? fallback;
}

export function editorialLabel(title, primary) {
  if (/\b(rumou?r|söylenti|iddia|reportedly|could launch)\b/i.test(title)) return 'rumor';
  if (/\b(leaks?|leaked|sızıntı|sızdırıldı)\b/i.test(title)) return 'leak';
  if (/\b(analysis|opinion|analiz)\b/i.test(title)) return 'analysis';
  return primary ? 'confirmed' : 'reported';
}

const ignored = new Set('the an a to for and of in on with new by is its this from ve ile için yeni bir da de'.split(' '));
const words = title => new Set((String(title ?? '').toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
  .match(/[\p{L}\d]+/gu) ?? []).filter(word => word.length > 1 && !ignored.has(word)));
const names = story => [story.sourceHeadline, story.title?.tr, story.title?.en, ...(story.references ?? []).map(ref => ref.headline)].filter(Boolean);
const models = title => [...String(title).toLowerCase().matchAll(/\b(iphone|pixel|galaxy s|rtx|rx|ryzen)\s*(\d{1,5})(?:\s*(pro max|pro|ultra|plus|mini|ti|super))?\b/g)]
  .map(([,family,number,tier]) => family + ':' + number + ':' + (tier ?? 'base'));

export function incompatibleModels(left,right) {
  const a = models(left.sourceHeadline ?? left.title?.en);
  const b = models(right.sourceHeadline ?? right.title?.en);
  return a.length > 0 && b.length > 0 && !a.some(model => b.includes(model));
}

export function sameEvent(left, right) {
  if (left.cve && right.cve) return left.cve.toUpperCase() === right.cve.toUpperCase();
  const age = Math.abs(Date.parse(left.publishedAt) - Date.parse(right.publishedAt));
  if (!Number.isFinite(age) || age > 72 * 3600000 || left.category !== right.category || incompatibleModels(left,right)) return false;
  const anchors = [left.topicAnchor,right.topicAnchor].filter(Boolean);
  if (anchors.some(anchor=>[left,right].every(item=>[...words(anchor)].every(token=>words(names(item)[0]).has(token))))) return true;
  return names(left).some(a => names(right).some(b => {
    const first = words(a), second = words(b);
    const leftModels = models(a), rightModels = models(b);
    if (leftModels.length && rightModels.length && !leftModels.some(model => rightModels.includes(model))) return false;
    const common = [...first].filter(word => second.has(word)).length;
    return common >= 3 && common / new Set([...first, ...second]).size >= 0.56;
  }));
}

export function rankTopics(records, now) {
  const recent = records.filter(item => {
    const age = now - Date.parse(item.publishedAt);
    return age >= 0 && age <= 72 * 3600000;
  }).sort((a,b) => Number(Boolean(b.evidence)) - Number(Boolean(a.evidence)) ||
    Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const groups = [];
  for (const story of recent) {
    const group = groups.find(items => sameEvent(items[0], story));
    if (group) group.push(story);
    else groups.push([story]);
  }
  const topics = groups.flatMap(group => {
    const independent = [...new Map(group.map(item => [item.originGroup ?? item.publisherGroup ?? item.sourceId, item])).values()];
    let lead = group.find(item => item.evidence && !item.discoveryOnly);
    const reports = independent.filter(item => item.discoveryOnly && item.originGroup &&
      typeof item.reportEvidence === 'string' && item.reportEvidence.length>=100 &&
      ['reported','leak','rumor'].includes(item.editorialLabel));
    if (!lead && reports.length >= 2) {
      const label = reports.some(item => item.editorialLabel === 'rumor') ? 'rumor'
        : reports.some(item => item.editorialLabel === 'leak') ? 'leak' : 'reported';
      lead = { ...reports[0], editorialLabel: label, sourceExcerpts:reports.slice(0,2).map(item=>item.sourceHeadline),
        evidence: 'Public reports describe unconfirmed claims. ' +
          reports.slice(0,2).map(item => item.sourceName + ': ' + item.reportEvidence.slice(0,350)).join(' | ') };
    }
    if (!lead) return [];
    const references = independent.slice(0, 4).map(item => ({
      name: item.sourceName, url: canonicalUrl(item.sourceUrl), headline: item.sourceHeadline ?? item.title.en,
      publishedAt: item.publishedAt, discoveryOnly: Boolean(item.discoveryOnly)
    })).filter(item => item.url);
    const hours = (now - Date.parse(lead.publishedAt)) / 3600000;
    const score = (hours <= 24 ? 25 : 0) + (72 - hours) / 4 + Math.min(independent.length - 1, 3) * 6 +
      (lead.priority ?? 0) + (lead.exploited ? 8 : (lead.severity?.score ?? 0) >= 7 ? 6 : 0) +
      (Object.hasOwn(topicCategories, lead.category) ? 4 : 0);
    return [{ ...lead, references, topicScore: Math.round(score), independentSources: independent.length }];
  });
  return topics.sort((a,b) => b.topicScore - a.topicScore || b.publishedAt.localeCompare(a.publishedAt));
}
