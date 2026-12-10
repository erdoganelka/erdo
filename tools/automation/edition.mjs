
import { execFile } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { duplicate, editorialIssue } from './editorial-quality.mjs';
import { editorialBudget, generateValidated } from './editorial-recovery.mjs';
import { pixabayMedia } from './pixabay.mjs';
import { pexelsMedia } from './pexels.mjs';
import { editorialIllustration } from './editorial-illustration.mjs';
import { commonsMedia, validCommonsCredit } from './commons.mjs';
import { reasonCode, screenTopics } from './editorial-selection.mjs';
import { canonicalUrl, fingerprint, readJson, repo, save, state } from './state.mjs';

const run = promisify(execFile);
const approvedFile = 'content/approved-news.json';
const digestFor = item => fingerprint([4,item.sourceUrl,item.publishedAt,item.title.en,item.evidence,item.editorialLabel,item.factSheet,item.sourceExcerpts]);
const priority = item => Math.max(item.priority ?? 0, item.exploited ? 4 : (item.severity?.score ?? 0) >= 7 ? 3 : 0);
const draftArticle = (item, draft, photo) => ({
  id: item.id, slug: 'source-' + item.id,
  status: 'source-verified', reviewStatus: 'approved', editorialApproval: { type: 'AUTOMATED_VALIDATION', version: 1 },
  category: item.category, sourceName: item.sourceName, sourceUrl: canonicalUrl(item.sourceUrl),
  sourceHeadline: item.sourceHeadline ?? item.title.en, sourceLanguage: item.sourceLanguage ?? 'en',
  editorialLabel: item.editorialLabel, references: item.references, topicScore: item.topicScore,
  publishedAt: item.publishedAt, dateKind: item.dateKind ?? 'published',
  priority: priority(item), ...(item.cve ? { cve: item.cve } : {}),
  ...(item.severity ? { severity: item.severity } : {}), ...(item.exploited ? { exploited: true } : {}),
  title: { tr: draft.titleTr, en: draft.titleEn }, summary: { tr: draft.summaryTr, en: draft.summaryEn },
  body: { tr: draft.bodyTr, en: draft.bodyEn }, media: [{
    imageUrl: '/portal/news-' + photo.file, mediaType: photo.file.endsWith('.svg') ? 'editorial-illustration' : 'photo',
    credit: photo.credit, sourceUrl: photo.sourceUrl, license: photo.license, licenseUrl: photo.licenseUrl,
    licenseVerificationStatus: 'verified', altText: photo.altText,
    ...(photo.approvedLocal ? {approvedLocal:true} : {}),
    ...(!photo.approvedLocal || photo.representative ? {representative:true} : {}),
    ...(photo.transformed ? {transformed:true} : {}),
    ...(photo.thumbnail ? {thumbnail:'/portal/news-'+photo.thumbnail,width:photo.width} : {})
  }]
});

export async function stageCatalog(baseline, articles, mediaDirectory, sourceCheckAt) {
  if (!articles.length) return null;
  if (articles.length > 3) throw new Error('Publication batch exceeds three articles.');
  const unique = [...baseline.articles];
  const media = [];
  for (const item of articles) {
    if (duplicate(item, unique) || item.status !== 'source-verified' || item.reviewStatus !== 'approved' ||
        !['HUMAN_APPROVED','AUTOMATED_VALIDATION'].includes(item.editorialApproval?.type)) {
      throw new Error('Invalid publication candidate.');
    }
    const image = item.media?.[0];
    const file = image?.imageUrl?.match(/^\/portal\/news-([a-f0-9]{16}-(?:\d+\.webp|0\.svg))$/)?.[1];
    const source = URL.canParse(image?.sourceUrl) ? new URL(image.sourceUrl) : null;
    const providerValid = source && [
      ['Pixabay','https://pixabay.com/service/license-summary/',['pixabay.com','www.pixabay.com'],'/photos/'],
      ['Pexels','https://www.pexels.com/license/',['www.pexels.com'],'/photo/']
    ].some(([name,license,hosts,prefix])=>image.licenseUrl===license && image.credit?.endsWith(' / '+name) &&
      hosts.includes(source.hostname) && source.pathname.startsWith(prefix));
    const localValid = image?.approvedLocal === true && source?.protocol === 'https:' && image.license && image.credit;
    if (!file?.startsWith(item.id + '-') || image.licenseVerificationStatus !== 'verified' ||
        !(providerValid || localValid || validCommonsCredit(image,source)) || source.protocol !== 'https:' ||
        source.username || source.password || source.port || source.search || source.hash ||
        !image.altText?.tr || !image.altText?.en) throw new Error('Invalid publication media metadata.');
    unique.push(item);
    media.push({ file, path: image.imageUrl.slice(1) });
    if (image.thumbnail) {
      const small=file.replace('.webp','-small.webp');
      if (image.thumbnail !== '/portal/news-'+small || image.width !== 960) throw new Error('Invalid article thumbnail.');
      media.push({file:small,path:image.thumbnail.slice(1)});
    }
  }
  const next = { ...baseline, articles: unique };
  if (sourceCheckAt) next.editorialFreshness = { sourceCheckAt };
  const digest = fingerprint(next);
  const root = new URL('publication-' + digest + '/', state);
  await mkdir(new URL('portal/', root), { recursive: true });
  for (const entry of media) await copyFile(new URL(entry.file, mediaDirectory), new URL(entry.path, root));
  await writeFile(new URL('catalog.json', root), JSON.stringify(next, null, 2) + '\n');
  const manifest = { base: fingerprint(baseline), digest, slugs: articles.map(item => item.slug),
    media: await Promise.all(media.map(async entry=>({ path:entry.path,
      digest:fingerprint((await readFile(new URL(entry.path,root))).toString('base64')) }))) };
  await run(process.execPath, ['tools/site.mjs', '--build'], {
    cwd: fileURLToPath(repo), timeout: 30000, env: { ...process.env, PORTAL_PUBLICATION_STAGE: fileURLToPath(root) }
  });
  await writeFile(new URL('manifest.json', root), JSON.stringify(manifest, null, 2) + '\n');
  await save('validated-publication.json', { ...manifest, directory: 'publication-' + digest });
  return manifest;
}

export async function prepareEdition(raw, baseline, { groq, pixabay, pexels, sourceCheckAt, commons = false, allowTextOnly = false, now = Date.now() }) {
  const previous = await readJson(state, 'editorial-quarantine.json', { records: [] });
  const quarantined = new Map(previous.records.map(item => [item.id,item]));
  const cache = await readJson(state, 'editorial-validated-drafts.json', { records: [] });
  const reusable = new Map(cache.records.map(record => [record.id,record]));
  const budget = editorialBudget();
  const stats = { reusedDrafts:0, duplicates:0, quarantined:0 };
  const priorIssue=item=>{
    const prior=quarantined.get(item.id);
    return prior?.fingerprint===fingerprint(item.evidence)&&(!prior.retryAfter||prior.retryAfter>now) ? prior.reason : null;
  };
  const {selected,decisions}=screenTopics(raw,baseline.articles,now,3,priorIssue);
  stats.duplicates=decisions.filter(row=>row.code==='duplicate').length;
  stats.quarantined=decisions.filter(row=>row.state==='rejected'&&row.code!=='duplicate').length;
  stats.decisions=decisions;
  const reject = (item, reason, retry = false) => {
    quarantined.set(item.id, { id:item.id, reason, fingerprint:fingerprint(item.evidence),
      ...(retry ? { retryAfter:now + 6 * 3600000 } : {}) });
    stats.quarantined++;
    const decision=decisions.find(row=>row.id===item.id&&row.source===item.sourceId&&row.state==='selected');
    if(decision)Object.assign(decision,{state:'rejected',code:reasonCode(reason),detail:reason});
  };
  stats.selected=selected.map(item=>({id:item.id,source:item.sourceId,publishedAt:item.publishedAt}));
  if (!selected.length || !groq) return { ...stats,...budget, candidates:0, reason:selected.length ? 'missing-groq-key' : 'no-eligible-candidate' };
  const parsed = new Map();
  let groqCoolingDown = false;
  for (const item of selected) {
    const cached = reusable.get(item.id);
    if (cached?.digest === digestFor(item) && !editorialIssue(item,cached.draft)) {
      parsed.set(item.id,cached.draft);
      stats.reusedDrafts++;
      continue;
    }
    if (groqCoolingDown) { reject(item,'groq-rate-limit',true); continue; }
    try {
      const {draft,reason} = await generateValidated(item,groq,budget);
      if (!draft) { reject(item,reason,reason === 'editorial-budget'); continue; }
      parsed.set(item.id,draft);
      reusable.set(item.id,{id:item.id,digest:digestFor(item),draft});
    } catch (error) {
      groqCoolingDown = /^HTTP 429$/.test(error.message);
      reject(item,groqCoolingDown?'groq-rate-limit':error.providerCode
        ? 'validation-provider-'+error.providerCode : 'generation-or-validation-unavailable',true);
    }
  }
  await save('editorial-validated-drafts.json',{records:[...reusable.values()].slice(-90)});
  const publishedMedia = baseline.articles.flatMap(item=>item.media??[]);
  const usedImages = publishedMedia.flatMap(image => {
    const id = image.imageUrl?.match(/^\/portal\/news-[a-f0-9]{16}-(\d+)\.webp$/)?.[1];
    return id ? [Number(id)] : [];
  });
  const candidates=selected.filter(item=>parsed.has(item.id));
  const excludeUrls = publishedMedia.map(item=>item.sourceUrl);
  const reusableMedia = await readJson(repo,'content/media-candidates.json',{records:[]});
  const localImages=new Map();
  for(const item of candidates){
    const local=reusableMedia.records.find(record=>record.articleId===item.id&&record.approvedLocal===true&&
      /^\/portal\/[a-z0-9-]+\.webp$/.test(record.imageUrl??'')&&record.licenseVerificationStatus==='verified'&&
      !publishedMedia.some(media=>media.imageUrl===record.imageUrl||media.sourceUrl===record.sourceUrl));
    if(!local)continue;
    const file=item.id+'-0.webp';
    await mkdir(new URL('review-media/',state),{recursive:true});
    await copyFile(new URL(local.imageUrl.slice(1),repo),new URL('review-media/'+file,state));
    localImages.set(item.id,{...local,file,thumbnail:undefined});
  }
  const openMedia = commons ? await commonsMedia(candidates.filter(item=>!localImages.has(item.id)),new URL('review-media/',state),excludeUrls)
    : {selected:new Map(),stats:{searches:0,downloadRequests:0,downloads:0}};
  const other = candidates.filter(item=>!localImages.has(item.id)&&!openMedia.selected.has(item.id));
  const primary = await pexelsMedia(other,pexels,{excluded:excludeUrls});
  const imageResults = await pixabayMedia(other.filter(item=>!primary.selected.has(item.id)),pixabay,
    { requireRelevance:true, excludedIds:usedImages });
  const articles = [];
  for (const item of candidates) {
    let image = localImages.get(item.id) ?? openMedia.selected.get(item.id) ?? primary.selected.get(item.id) ?? imageResults.selected.get(item.id);
    if (!image && !allowTextOnly) {
      image ??= await editorialIllustration(item,parsed.get(item.id),new URL('review-media/',state));
    }
    if (!image) { reject(item,pexels||pixabay?'image-unavailable-or-irrelevant':'unattended-image-permission-required',true); continue; }
    articles.push(draftArticle(item,parsed.get(item.id),image));
    const decision=decisions.find(row=>row.id===item.id&&row.source===item.sourceId&&row.state==='selected');
    if(decision)decision.state='validated';
    quarantined.delete(item.id);
  }
  await save('editorial-quarantine.json',{records:[...quarantined.values()].slice(-180)});
  const manifest = await stageCatalog(baseline,articles,new URL('review-media/',state),sourceCheckAt);
  return { ...stats,...budget, validatedText:parsed.size, media:imageResults.stats, pexels:primary.stats, commons:openMedia.stats,
    candidates:articles.length, reason: manifest ? 'validated-package' : 'no-candidate-passed-editorial-and-media-gates', manifest };
}

export async function applyPublication() {
  if (process.env.PORTAL_ACTIVATION !== 'approved' ||
      process.env.GITHUB_REF !== 'refs/heads/master' || process.env.GITHUB_ACTIONS !== 'true') {
    throw new Error('Production publication activation is disabled.');
  }
  const manifest = await readJson(state,'validated-publication.json');
  if (!/^[a-f0-9]{64}$/.test(manifest.digest) || manifest.directory !== 'publication-' + manifest.digest) {
    throw new Error('Invalid publication manifest.');
  }
  const stage = new URL(manifest.directory+'/',state);
  const baseline = await readJson(repo,approvedFile);
  const next = await readJson(stage,'catalog.json');
  if (fingerprint(baseline) !== manifest.base || fingerprint(next) !== manifest.digest ||
      fingerprint(next.articles.slice(0,baseline.articles.length)) !== fingerprint(baseline.articles) ||
      next.articles.length <= baseline.articles.length || fingerprint(await readJson(stage,'manifest.json')) !==
        fingerprint(Object.fromEntries(Object.entries(manifest).filter(([key])=>key!=='directory')))) {
    throw new Error('Publication baseline or validated manifest changed.');
  }
  for (const image of manifest.media) {
    if (!/^portal\/news-[a-f0-9]{16}-(?:\d+(?:-small)?\.webp|0\.svg)$/.test(image.path) ||
        fingerprint((await readFile(new URL(image.path,stage))).toString('base64')) !== image.digest) {
      throw new Error('Publication media failed its integrity check.');
    }
  }
  for (const image of manifest.media) await copyFile(new URL(image.path,stage),new URL(image.path,repo));
  const temporary = new URL('content/.approved-news.next',repo);
  if (next.editorialFreshness) next.editorialFreshness.publishedAt = new Date().toISOString();
  await writeFile(temporary,JSON.stringify(next,null,2)+'\n');
  await rename(temporary,new URL(approvedFile,repo));
  return manifest;
}

export async function testPexels(key) {
  const baseline = await readJson(repo,approvedFile);
  const cache = await readJson(state,'editorial-validated-drafts.json',{records:[]});
  const source = await readJson(state,'portal-news.json',{articles:[]});
  const quarantine = await readJson(state,'editorial-quarantine.json',{records:[]});
  const waiting = new Set(quarantine.records.filter(item=>item.reason==='unattended-image-permission-required').map(item=>item.id));
  const eligible = source.articles.filter(item=>waiting.has(item.id) && !sourceIssue(item) && !duplicate(item,baseline.articles))
    .map(item=>({item,record:cache.records.find(record=>record.id===item.id && record.digest===digestFor(item))}))
    .filter(({item,record})=>record && !editorialIssue(item,record.draft));
  const excluded = baseline.articles.flatMap(story=>(story.media??[]).map(image=>image.sourceUrl));
  const media = await pexelsMedia(eligible.slice(0,1).map(({item})=>item),key,{limit:1,excluded});
  const articles = eligible.flatMap(({item,record})=>{
    const photo=media.selected.get(item.id);
    return photo?[draftArticle(item,record.draft,photo)]:[];
  });
  const manifest = await stageCatalog(baseline,articles,new URL('review-media/',state));
  const report={approvedBaseline:baseline.articles.length,reusedText:eligible.length,
    groqRequests:0,pixabayRequests:0,pexels:media.stats,
    reviewOnly:true,missingKey:!key,manifest,
    articles:articles.map(item=>({id:item.id,source:item.sourceUrl,media:item.media[0]}))};
  await save('pexels-test-report.json',report);
  return report;
}
