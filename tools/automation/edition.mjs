import { editorialImageOptions, stockSubjectMatches } from '../editorial-images.mjs';
import { discoverEditorialImages } from './image-discovery.mjs';

import { execFile } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { duplicate, sourceIssue, editorialIssue } from './editorial-quality.mjs';
import { generateValidated } from './editorial-recovery.mjs';
import { pixabayMedia } from './pixabay.mjs';
import { pexelsMedia } from './pexels.mjs';
import { editorialIllustration } from './editorial-illustration.mjs';
import { canonicalUrl, fingerprint, readJson, repo, save, state } from './state.mjs';

const run = promisify(execFile);
const approvedFile = 'content/approved-news.json';
const digestFor = item => fingerprint([1,item.sourceUrl,item.publishedAt,item.title.en,item.evidence]);
const priority = item => Math.max(item.priority ?? 0, item.exploited ? 4 : (item.severity?.score ?? 0) >= 7 ? 3 : 0);
const draftArticle = (item, draft, photo) => ({
  id: item.id, slug: 'source-' + item.id,
  status: 'source-verified', reviewStatus: 'approved', editorialApproval: { type: 'AUTOMATED_VALIDATION', version: 1 },
  category: item.category, sourceName: item.sourceName, sourceUrl: canonicalUrl(item.sourceUrl),
  sourceHeadline: item.sourceHeadline ?? item.title.en, sourceLanguage: item.sourceLanguage ?? 'en',
  publishedAt: item.publishedAt, dateKind: item.dateKind ?? 'published',
  priority: priority(item), ...(item.cve ? { cve: item.cve } : {}),
  ...(item.severity ? { severity: item.severity } : {}), ...(item.exploited ? { exploited: true } : {}),
  title: { tr: draft.titleTr, en: draft.titleEn }, summary: { tr: draft.summaryTr, en: draft.summaryEn },
  body: { tr: draft.bodyTr, en: draft.bodyEn }, media: [{
    imageUrl: '/portal/news-' + photo.file, mediaType: !photo.approvedLocal ? 'photo' : photo.mediaType ?? 'photo',
    credit: photo.credit, sourceUrl: photo.sourceUrl, license: photo.license, licenseUrl: photo.licenseUrl,
    licenseVerificationStatus: 'verified', altText: photo.altText,
    ...(photo.approvedLocal ? {approvedLocal:true} : {}),
    ...(photo.resized ? {resized:true} : {}),
    ...(photo.headlineFree ? {headlineFree:true} : {}),
    ...(photo.representative ? {representative:true} : {}),
    ...(photo.darkMat ? {darkMat:true} : {}),
    ...(photo.contain ? {contain:true} : {}),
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
        !(providerValid || localValid) || source.protocol !== 'https:' ||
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

export async function prepareEdition(raw, baseline, { groq, pixabay, pexels, sourceCheckAt, allowTextOnly = false, now = Date.now() }) {
  const previous = await readJson(state, 'editorial-quarantine.json', { records: [] });
  const quarantined = new Map(previous.records.map(item => [item.id,item]));
  const cache = await readJson(state, 'editorial-validated-drafts.json', { records: [] });
  const reusable = new Map(cache.records.map(record => [record.id,record]));
  const stats = { generationRequests:0, validationRequests:0, corrections:0, groqTokens:0, reusedDrafts:0,
    duplicates:0, quarantined:0, decisions:[] };
  const decision = (item,stage,code,extras={})=>stats.decisions.push({id:item.id,source:item.sourceId,
    category:item.category,publisher:item.publisherGroup ?? item.sourceId,stage,code,...extras});
  const selected = [];
  const eligible = [];
  const reject = (item, reason, retry = false) => {
    quarantined.set(item.id, { id:item.id, reason, policy:2, fingerprint:fingerprint(item.evidence),
      ...(retry ? { retryAfter:now + 6 * 3600000 } : {}) });
    stats.quarantined++;
  };
  const recent = item => now - Date.parse(item.publishedAt) <= 24 * 3600000;
  for (const item of [...raw].sort((a,b)=>Number(recent(b))-Number(recent(a))||priority(b)-priority(a)||Date.parse(b.publishedAt)-Date.parse(a.publishedAt))) {
    if (duplicate(item,[...baseline.articles,...eligible])) { stats.duplicates++; decision(item,'screen','duplicate'); continue; }
    const prior = quarantined.get(item.id);
    if (prior?.policy===2 && prior.fingerprint === fingerprint(item.evidence) && (!prior.retryAfter || prior.retryAfter > now)) {
      decision(item,'quarantine',prior.reason);
      continue;
    }
    const reason = sourceIssue(item, now);
    if (reason) { reject(item,reason); decision(item,'screen',reason); continue; }
    eligible.push(item);
  }
  const publishers=new Set();
  const categories=new Set();
  stats.eligible=eligible.length;
  while (eligible.length && selected.length<3) {
    const group=item=>item.publisherGroup ?? item.sourceId;
    const newestTier=eligible.filter(item=>recent(item)===recent(eligible[0]));
    const next=newestTier.find(item=>!publishers.has(group(item))&&!categories.has(item.category))
      ?? newestTier.find(item=>!publishers.has(group(item))) ?? eligible[0];
    eligible.splice(eligible.indexOf(next),1);
    publishers.add(group(next));
    categories.add(next.category);
    selected.push(next);
    decision(next,'rank','selected');
  }
  for (const item of eligible) decision(item,'rank','edition-capacity');
  stats.selected=selected.map(item=>({id:item.id,source:item.sourceId,publishedAt:item.publishedAt}));
  const unresolved = stats.decisions.some(row=>row.stage==='quarantine' &&
    /^(?:provider-|(?:generation|validation)-)/.test(row.code));
  if (!selected.length || !groq) {
    await save('editorial-quarantine.json',{records:[...quarantined.values()].slice(-180)});
    return { ...stats, candidates:0,
      terminal:selected.length || unresolved ? 'FAILED_WITH_REASON' : 'NO_ELIGIBLE_NEWS',
      reason:selected.length ? 'missing-groq-key' : unresolved ? 'provider-quarantine' : 'no-eligible-candidate' };
  }
  const parsed = new Map();
  let groqCoolingDown = false;
  let operationalFailure=false;
  for (const item of selected) {
    const cached = reusable.get(item.id);
    if (cached?.digest === digestFor(item) && !editorialIssue(item,cached.draft)) {
      parsed.set(item.id,cached.draft);
      stats.reusedDrafts++;
      continue;
    }
    if (groqCoolingDown) { decision(item,'validation','provider-quota'); continue; }
    const result=await generateValidated(item,groq,stats);
    decision(item,'validation',result.reason ?? 'validated',{attempts:result.attempts});
    if (!result.draft) {
      groqCoolingDown=result.reason==='provider-quota';
      operationalFailure ||= Boolean(result.failed) || result.reason==='editorial-budget';
      if (result.reason!=='editorial-budget') reject(item,result.reason,result.failed);
      continue;
    }
    parsed.set(item.id,result.draft);
    reusable.set(item.id,{id:item.id,digest:digestFor(item),draft:result.draft});
  }
  await save('editorial-validated-drafts.json',{records:[...reusable.values()].slice(-90)});
  const publishedMedia = baseline.articles.flatMap(item=>item.media??[]);
  const usedImages = publishedMedia.flatMap(image => {
    const id = image.imageUrl?.match(/^\/portal\/news-[a-f0-9]{16}-(\d+)\.webp$/)?.[1];
    return id ? [Number(id)] : [];
  });
  const candidates=selected.filter(item=>parsed.has(item.id));
  const matches = new Map(candidates.map(item=>[item.id,editorialImageOptions({...item,title:{en:parsed.get(item.id).titleEn,tr:parsed.get(item.id).titleTr}})]));
  const needsDiscovery = candidates.filter(item=>!matches.get(item.id).some(image=>image.mediaType==='photo' && !image.representative));
  const discovery = allowTextOnly ? {selected:new Map(),stats:{requests:0}} :
    await discoverEditorialImages(needsDiscovery.map(item=>({...item,hasReviewedCover:matches.get(item.id).length>0})),{excluded:publishedMedia.map(item=>item.sourceUrl)})
      .catch(()=>({selected:new Map(),stats:{failures:1}}));
  const needsPhoto = candidates.filter(item=>!discovery.selected.has(item.id) && matches.get(item.id).length === 0 && stockSubjectMatches(item));
  const primary = await pexelsMedia(needsPhoto,pexels,{excluded:publishedMedia.map(item=>item.sourceUrl)});
  const imageResults = await pixabayMedia(needsPhoto.filter(item=>!primary.selected.has(item.id)),pixabay,
    { requireRelevance:true, excludedIds:usedImages });
  const reusableMedia = await readJson(repo,'content/media-candidates.json',{records:[]});
  const articles = [];
  for (const item of candidates) {
    let image=discovery.selected.get(item.id);
    if (!image && !allowTextOnly) {
      const matchesForArticle = matches.get(item.id);
      const local = matchesForArticle.find(record=>record.mediaType==='photo' && !record.representative) ??
        reusableMedia.records.find(record=>record.articleId===item.id && record.approvedLocal===true &&
        /^\/portal\/[a-z0-9-]+\.webp$/.test(record.imageUrl??'') && record.licenseVerificationStatus==='verified' &&
        !publishedMedia.some(media=>media.imageUrl===record.imageUrl||media.sourceUrl===record.sourceUrl)) ??
        matchesForArticle[0];
      if (local) {
        const file=item.id+'-0.webp';
        await mkdir(new URL('review-media/',state),{recursive:true});
        await copyFile(new URL(local.imageUrl.slice(1),repo),new URL('review-media/'+file,state));
        image={...local,file,thumbnail:undefined};
      }
    }
    image ??= primary.selected.get(item.id) ?? imageResults.selected.get(item.id);
    if (!image && !allowTextOnly) {
      image = await editorialIllustration(item,parsed.get(item.id),new URL('review-media/',state));
    }
    if (!image) { reject(item,pexels||pixabay?'image-unavailable-or-irrelevant':'unattended-image-permission-required',true); continue; }
    articles.push(draftArticle(item,parsed.get(item.id),image));
    quarantined.delete(item.id);
  }
  await save('editorial-quarantine.json',{records:[...quarantined.values()].slice(-180)});
  const manifest = await stageCatalog(baseline,articles,new URL('review-media/',state),sourceCheckAt);
  return { ...stats, validatedText:parsed.size, media:imageResults.stats, pexels:primary.stats,imageDiscovery:discovery.stats,
    candidates:articles.length, ...(!manifest ? {terminal:operationalFailure || parsed.size ? 'FAILED_WITH_REASON':'NO_ELIGIBLE_NEWS'} : {}),
    reason: manifest ? 'validated-package' : operationalFailure ? 'editorial-infrastructure-or-budget'
      : parsed.size ? 'unavailable-publication-media' : 'editorial-rejections', manifest };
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
  if (!Array.isArray(manifest.slugs) || !manifest.slugs.length || manifest.slugs.length>3 ||
      new Set(manifest.slugs).size!==manifest.slugs.length || fingerprint(next) !== manifest.digest ||
      fingerprint(await readJson(stage,'manifest.json')) !==
        fingerprint(Object.fromEntries(Object.entries(manifest).filter(([key])=>key!=='directory')))) {
    throw new Error('Validated manifest changed.');
  }
  const approved = next.articles.slice(-manifest.slugs.length);
  if (approved.some((item,index)=>item.slug!==manifest.slugs[index])) throw new Error('Invalid manifest articles.');
  const present = approved.map(item=>baseline.articles.find(existing=>existing.slug===item.slug));
  const payload = ({portalPublishedAt,...item})=>fingerprint(item);
  const already = present.every((item,index)=>item && payload(item)===payload(approved[index]));
  const original=next.articles.slice(0,-approved.length);
  const compatible=fingerprint(original)===fingerprint(baseline.articles.slice(0,original.length));
  if (!already && (!compatible || approved.some(item=>duplicate(item,baseline.articles)))) {
    throw new Error('Publication baseline changed or the edition conflicts with the current catalog.');
  }
  for (const image of manifest.media) {
    if (!/^portal\/news-[a-f0-9]{16}-(?:\d+(?:-small)?\.webp|0\.svg)$/.test(image.path)) {
      throw new Error('Publication media failed its integrity check.');
    }
    const staged=await readFile(new URL(image.path,stage));
    if (fingerprint(staged.toString('base64'))!==image.digest) throw new Error('Publication media failed its integrity check.');
    if (already) {
      const installed=await readFile(new URL(image.path,repo));
      // Git can change line endings on checkout; the downloaded artifact was checked byte-for-byte above.
      const comparable=bytes=>image.path.endsWith('.svg') ? Buffer.from(bytes.toString('utf8').replace(/\r\n/g,'\n')) : bytes;
      if (!comparable(installed).equals(comparable(staged))) throw new Error('Published media differs from the validated package.');
    }
  }
  if (already) return {...manifest,already:true};
  for (const image of manifest.media) await copyFile(new URL(image.path,stage),new URL(image.path,repo));
  const temporary = new URL('content/.approved-news.next',repo);
  const now=new Date().toISOString();
  for (const item of approved) item.portalPublishedAt=now;
  const updated={...baseline, articles:[...baseline.articles,...approved]};
  if (next.editorialFreshness || baseline.editorialFreshness) {
    const sourceCheckAt=[next.editorialFreshness?.sourceCheckAt,baseline.editorialFreshness?.sourceCheckAt].filter(Boolean).sort().at(-1);
    updated.editorialFreshness={sourceCheckAt,publishedAt:now};
  }
  await writeFile(temporary,JSON.stringify(updated,null,2)+'\n');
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
