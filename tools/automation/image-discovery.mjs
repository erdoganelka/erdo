import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, rm, stat } from 'node:fs/promises';
import { requestClient } from '../news-fetch.mjs';
import { sources } from '../news-sources.mjs';
import { feedText } from '../news-xml.mjs';
import { localWebp } from './local-webp.mjs';
import { readJson, save, state } from './state.mjs';

const day = 86_400_000;
const cacheName = 'image-discovery-v4.json';
const headers = { 'User-Agent': 'ErdoganOzdemirEditorial/1.0 (https://erdoganozdemir.com/contact.html)' };
const text = value => feedText(String(value ?? '').slice(0,1800)).trim();
const hash = value => createHash('sha256').update(value).digest('hex');
const ignored = new Set('a an and are as at be by for from how in into is it its new now of on or our the to with your announces announced launch launches update introduces introducing available version preview release support first more behind invites awards announced investing build make faster interview media report image photo file jpg jpeg png'.split(' '));
const tokens = value => (value.normalize('NFKC').toLowerCase().replace(/([a-z])(\d)/g,'$1 $2').match(/[\p{L}\p{N}]+/gu) ?? [])
  .filter(word => !ignored.has(word) && (word.length >= 2 || /^\d$/.test(word)));
const alphabetic = value => /\p{L}/u.test(value);
const ownWork = value => /^(?:own work|self-photographed|travail personnel|eigenes werk)[.!]?$/i.test(value);
const variant = /^(?:pro|max|ultra|super|ti|plus|slim|lite|mini|xtx|xt)$/i;

export function visualTopic(item) {
  const title = text(item.sourceHeadline || item.title?.en || item.title?.tr);
  const raw = title.match(/[\p{L}\p{N}][\p{L}\p{N}.'-]*/gu) ?? [];
  const model = [];
  const phrases = [];
  for (let index=0; index<raw.length; index++) {
    const word = raw[index];
    const previous = raw[index-1] ?? '';
    const compactModel = /^[a-z]{1,8}-?\d{1,5}[a-z]{0,3}$/i.test(word);
    const modelNumber = /^(?:\d{1,5}[a-z]?|[IVX]{2,5})$/.test(word) && !/^20\d{2}$/.test(word);
    const modelPrefix = alphabetic(previous) && !ignored.has(previous.toLowerCase());
    if (compactModel || (modelNumber && modelPrefix)) {
      const phrase = compactModel && !(modelPrefix && /^\p{Lu}/u.test(previous)) ? [word] : [previous,word];
      for (let offset=1; offset<=2 && variant.test(raw[index+offset] ?? ''); offset++) {
        phrase.push(raw[index+offset]);
      }
      if (!compactModel && /^\p{Lu}/u.test(previous) && /^\p{Lu}/u.test(raw[index-2] || "") && !ignored.has(raw[index-2].toLowerCase())) phrase.unshift(raw[index-2]);
      model.push(tokens(phrase.join(' ')));
    }
    if (/^\p{Lu}/u.test(word) && /^\p{Lu}/u.test(previous) &&
        !ignored.has(word.toLowerCase()) && !ignored.has(previous.toLowerCase())) {
      phrases.push(tokens(previous+' '+word).join(' '));
    }
  }
  const keywords = [...new Set(tokens(title).filter(word=>word.length>=3 && alphabetic(word)))];
  const phrase = model[0]?.join(' ') ?? phrases[0];
  const context = /\b(?:investing|investment|housing|transport|infrastructure|regeneration)\b/i.test(title)
    ? text(item.evidence).match(/\b(?:housing|architecture|railway|airport|bridge|power station)\b/i)?.[0] : null;

  const queries = [...new Set([phrase && '"'+phrase+'"'+(context ? ' '+context : ''),

    ...phrases.filter(value=>value!==phrase),keywords.slice(0,4).join(' ')].filter(Boolean))].slice(0,2);
  const places = [...title.matchAll(/\b(?:in|at|near|across|from) (\p{Lu}[\p{L}-]+(?: \p{Lu}[\p{L}-]+){0,2})/gu)].flatMap(m=>tokens(m[1]));
  return { model, phrases, keywords, queries, focus:phrase, places };
}

function safeSubject(caption){
  return !/\b(?:skyline|cityscape|drafthouse|hotel[s]?|stadium|landmark|arena|opera house|racing simulator|panorama|aerial view|street view|merchandise|cosplay)\b/i.test(caption);
}
export function visualScore(topic, caption) {
  if(!safeSubject(caption))return 0;
  const words = tokens(caption);
  const spaced = ' '+words.join(' ')+' ';
  const contains = phrase => spaced.includes(' '+phrase+' ');
  const exactModel = parts => words.some((_,index)=>parts.every((part,offset)=>words[index+offset]===part) &&
    !variant.test(words[index+parts.length] ?? ''));
  if (!words.length || (topic.focus && !contains(topic.focus)) ||
      topic.model.some(parts=>!exactModel(parts))) return 0;
  const overlap = topic.keywords.filter(word=>words.includes(word)).length;
  if (topic.places?.length && !topic.keywords.some(w=>!topic.places.includes(w) && words.includes(w))) return 0;
  const exact = topic.model.length || topic.phrases.filter(contains).length;
  if (overlap < 2 && !exact) return 0;
  return 10 * Number(Boolean(exact)) + overlap;
}

function secureUrl(value, base) {
  try {
    const url = new URL(value,base);
    return url.protocol==='https:' && !url.username && !url.password && !url.port ? url : null;
  } catch { return null; }
}

function licenseFor(value) {
  const url = secureUrl(String(value ?? '').replace(/^http:/i,'https:'));
  if (url?.hostname!=='creativecommons.org') return null;
  const match = /^\/licenses\/(by|by-sa)\/(2\.0|2\.5|3\.0|4\.0)\/?$/.exec(url.pathname);
  if (match) return { license:'CC '+match[1].toUpperCase()+' '+match[2],licenseUrl:url.origin+url.pathname.replace(/\/$/,'')+'/' };
  if (url.pathname.replace(/\/$/,'')==='/publicdomain/zero/1.0') {
    return {license:'CC0 1.0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/'};
  }
  return null;
}

export function commonsCandidate(page) {
  const image = page.imageinfo?.[0];
  if (!image || !['image/jpeg','image/png'].includes(image.mime) || image.width<800 ||
      image.width*image.height>35_000_000 || image.width/image.height<.58 || image.width/image.height>3.3) return null;
  const data = image.extmetadata ?? {};
  const get = key=>text(data[key]?.value);
  const description = get('ImageDescription');
  const credit = get('Artist');
  const rights = licenseFor(get('LicenseUrl'));
  const creatorSource = get('Credit');
  // Commons licensing metadata is a starting point. Require a self-produced
  // asset signal, or an identified NASA work with its specific PD marker.
  const nasa = /^(?:pd-usgov-nasa|pd)$/i.test(get('License')) && /\bNASA\b/.test(credit) &&
    /https?:\/\/(?:www\.)?(?:[a-z]+\.)?nasa\.gov\//i.test(creatorSource) &&
    !/\b(?:copyright|courtesy|provided by|artist.s? concepts?|rendering|illustration|esa|spacex)\b/i.test(description);
  if ((!rights || !ownWork(creatorSource)) && !nasa) return null;
  const asset = secureUrl(image.thumburl ?? image.url);
  const detail = secureUrl(image.descriptionurl);
  const caption = page.title?.replace(/^File:/,'').replace(/\.[^.]+$/,'') ?? '';
  if (!credit || credit.length>180 || !['https://upload.wikimedia.org','https://thumb.wikimedia.org'].includes(asset?.origin) ||
      !asset.pathname.startsWith('/wikipedia/commons/') ||
      detail?.origin!=='https://commons.wikimedia.org' || !detail.pathname.startsWith('/wiki/File:') ||
      get('Restrictions') || /\b(?:logo|icon|flag|map|screenshot|collage|poster|wordmark|symbol|seal|render|mockup|diagram|mission profile)\b/i.test(caption+' '+description) ||
      nasa && !/\/image-detail\//i.test(creatorSource)) return null;
  return { asset:'https://upload.wikimedia.org'+asset.pathname,sourceUrl:detail.origin+detail.pathname,credit,
    ...(nasa ? {license:'NASA / U.S. government work',licenseUrl:'https://www.nasa.gov/nasa-brand-center/images-and-media/'} : rights),
    caption, subject:nasa ? caption+' '+description : caption, mediaType:'photo',provider:'commons' };
}

function sourcePage(item) {
  const source = sources.find(record=>record.id===item.sourceId && typeof record.url==='string');
  const url = secureUrl(item.sourceUrl);
  if (!source || !url || ![new URL(source.url).hostname,...(source.hosts ?? [])].includes(url.hostname)) return null;
  return url;
}

// Source metadata identifies candidates, never grants rights by itself.
export function pageSignals(html,page,item) {
  const attr=(tag,key)=>tag.match(new RegExp('\\b'+key+'\\s*=\\s*["\\x27]([^"\\x27]+)','i'))?.[1];
  const leads=new Set();
  const add=value=>{if(!value)return;const url=secureUrl(value.replaceAll('&amp;','&'),page);
    if(url && leads.size<18) leads.add(url.href)};
  add(item.feedImage);
  for(const [tag] of html.matchAll(/<(?:meta|img)\b[^>]{1,3000}>/gi)) {
    if(/^<img/i.test(tag)) add(attr(tag,'src'));
    else if(/^(?:og:image|twitter:image)$/i.test(attr(tag,'property')||attr(tag,'name'))) add(attr(tag,'content'));
  }
  const article=html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1] || html;
  const excerpt=[...article.matchAll(/<p\b[^>]*>([\s\S]{1,1600}?)<\/p>/gi)].slice(0,9).map(x=>text(x[1])).join(' ');
  const body=[item.sourceHeadline,item.evidence,item.title?.en,excerpt].filter(Boolean).join(' ');
  // Publisher identity is a fallback, never a match for a specific model.
  const organization=(item.sourceName||'').replace(/\s+(?:Newsroom|Blog|News|Press|Releases).*$/i,'').trim();
  const named=/^[\p{L}\p{N}.-]+(?: [\p{L}\p{N}.-]+){0,2}$/u.test(organization) &&
    tokens(organization).length && body.toLowerCase().includes(organization.toLowerCase());
  const context=named ? organization+' office' : null;
  return {leads,context};
}

export function contextMatch(context,candidate){
  if(!context || candidate.provider!=='commons') return false;
  if(!context.endsWith(' office') || !safeSubject(candidate.caption))return false;
  const name=tokens(context.slice(0,-7)).join(' ');
  return Boolean(name && (' '+tokens(candidate.caption).join(' ')+' ').includes(' '+name+' ') &&
    /\b(?:office|headquarters|campus)\b/i.test(candidate.caption));
}

function officialCandidates(html, page, topic) {
  const candidates = [];
  for (const entry of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const tree = JSON.parse(entry[1]);
      const queue = [{node:tree,field:''}];
      for (let visited=0; queue.length && visited<200; visited++) {
        const {node,field}=queue.shift();
        if (!node || typeof node!=='object') continue;
        const asset=secureUrl(node.contentUrl || node.url,page);
        const license=licenseFor(node.license);
        const credit=text(node.creditText || node.creator?.name);
        const caption=text(node.caption || node.name || node.description);
        if ([node['@type']].flat().includes('ImageObject') && asset?.origin===page.origin &&
            /\.(?:jpe?g|png)$/i.test(asset.pathname) && license && credit && visualScore(topic,caption)) {
          candidates.push({asset:asset.href,sourceUrl:page.origin+page.pathname,credit,...license,caption,
            mediaType:field==='logo' ? 'brand' : 'photo',provider:'official'});
        }
        for (const [key,child] of Object.entries(node).slice(0,40)) {
          if (child && typeof child==='object') queue.push({node:child,field:Array.isArray(node) ? field : key});
        }
      }
    } catch { /* Invalid structured markup supplies no evidence of permission. */ }
  }
  return candidates;
}

// NASA's published media policy covers its own credited imagery, subject to
// individual rights notices. Require the same asset in the article figure.
function nasaArticlePhoto(html, page, topic) {
  if (page.origin!=='https://www.nasa.gov' || !page.pathname.startsWith('/news-release/')) return null;
  const asset=secureUrl(html.match(/<meta\b[^>]*property=["']og:image["']\s+content=["']([^"']+)["']/i)?.[1]);
  if (asset?.origin!==page.origin || !/^\/wp-content\/uploads\/\d{4}\/\d{2}\/.+\.jpe?g$/i.test(asset.pathname)) return null;
  for (const match of html.matchAll(/<figure\b[^>]*>([\s\S]{0,9000}?)<\/figure>(?:\s*(<figcaption\b[^>]*>[\s\S]{0,2000}?<\/figcaption>))?/gi)) {
    if (!match[1].includes(asset.pathname)) continue;
    const caption=text(match[0].match(/class=["'][^"']*hds-caption-text[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1]);
    const credit=text(match[0].match(/class=["'][^"']*hds-credits[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1]).replace(/^Credit:\s*/i,'');
    if (!/^NASA\/[\p{L}][\p{L} .’-]+$/u.test(credit) || !visualScore(topic,caption) ||
        /\b(?:courtesy|copyright|artist.s? concepts?|rendering|illustration|esa|spacex)\b/i.test(caption)) continue;
    const resized=asset.pathname+'?resize=';
    const variant=match[1].split(/\s+/).find(part=>part.startsWith(asset.origin+resized) && /\?resize=1024,\d+$/.test(part));
    return {asset:variant ?? asset.origin+asset.pathname,sourceUrl:page.origin+page.pathname,credit,caption,
      license:'NASA media usage guidelines',licenseUrl:'https://www.nasa.gov/nasa-brand-center/images-and-media/',
      mediaType:'photo',provider:'official',representative:true};
  }
  return null;
}

export async function discoverEditorialImages(items, { excluded = [] } = {}) {
  const started=performance.now();
  const deadline=started+45_000;
  const directory = new URL('review-media/',state);
  const storage = new URL('image-discovery/',state);
  const stats = { requests:0, search:0, pages:0, downloads:0, bytes:0, cacheHits:0, failures:0, outcomes:[] };
  const selected = new Map();
  if (!items.length) return {selected,stats};
  const index = await readJson(state,cacheName,{entries:{}}).catch(()=>({entries:{}}));
  const entries = new Map(Object.entries(index.entries ?? {}).filter(([,entry])=>Date.now()-entry.at<14*day));
  const request = requestClient({requests:12,retries:0,timeout:5500,maxBytes:1_400_000});
  const download = requestClient({requests:3,retries:0,timeout:7500,maxBytes:3_000_000,binary:true});
  const used = new Set(excluded);
  const lookup = async (url, kind) => {
    if (performance.now()>=deadline) throw new Error('image discovery time budget exhausted');
    stats.requests++;
    stats[kind]++;
    return request(url,{headers,redirect:'error'});
  };
  for (const item of items.slice(0,3)) {
    if (performance.now()>=deadline) break;
    if (!/^[a-f0-9]{16}$/.test(item.id)) continue;
    const topic=visualTopic(item);
    const outcome={id:item.id,queries:topic.queries};
    stats.outcomes.push(outcome);
    if (!topic.queries.length && !item.sourceUrl) { outcome.result='no-visual-subject'; continue; }
    const key=hash(JSON.stringify(['subject-5',item.sourceUrl,topic.queries,item.sourceName]));
    const cached=entries.get(key);
    const file=item.id+'-0.webp';
    try {
      if (cached?.image && !used.has(cached.image.sourceUrl) && /^[a-f0-9]{64}$/.test(cached.digest)) {
        await mkdir(directory,{recursive:true});
        const asset=new URL(cached.digest+'.webp',storage);
        if (hash(await readFile(asset))===cached.digest) {
          await copyFile(asset,new URL(file,directory));
          selected.set(item.id,{...cached.image,file});
          used.add(cached.image.sourceUrl);
          stats.cacheHits++;
          outcome.result='cache-hit';
          continue;
        }
      }
    } catch { /* Missing or corrupted caches can be rebuilt. */ }
    if (cached && !cached.image && Date.now()-cached.at<6*3600_000) {
      stats.cacheHits++; outcome.result='cached-no-image'; continue;
    }
    const choices=[];
    let signals=pageSignals("",item.sourceUrl,item);
    const page=sourcePage(item);
    if (page) {
      try {
        const html=await lookup(page.href,'pages');
        signals=pageSignals(html,page,item);
        outcome.sourceImages=signals.leads.size;
        choices.push(...officialCandidates(html,page,topic));
        const nasa=nasaArticlePhoto(html,page,topic);
        if (nasa) choices.push(nasa);
        const resource=[...html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([^<]{1,110})<\/a>/gi)]
          .find(link=>/\b(?:press (?:kit|room)|media (?:library|kit|assets)|brand assets)\b/i.test(text(link[2])) &&
            secureUrl(link[1],page)?.origin===page.origin && !/\.(?:zip|pdf|rar)(?:$|\?)/i.test(link[1]));
        if (resource && !choices.length) {
          const library=secureUrl(resource[1],page);
          choices.push(...officialCandidates(await lookup(library.href,'pages'),library,topic));
        }
      } catch { stats.failures++; }
    }
    const queries=[...new Set([...topic.queries.slice(0,signals.context && !item.hasReviewedCover ? 1 : 2),!item.hasReviewedCover && signals.context].filter(Boolean))];
    outcome.queries=queries;
    for (const query of queries) {
      if (choices.some(candidate=>candidate.mediaType==='photo' && visualScore(topic,candidate.caption)>=12)) break;
      try {
        const params=new URLSearchParams({action:'query',generator:'search',gsrnamespace:'6',gsrsearch:query,gsrlimit:'15',
          prop:'imageinfo',iiprop:'url|size|mime|extmetadata',iiurlwidth:'960',formatversion:'2',format:'json'});
        const result=JSON.parse(await lookup('https://commons.wikimedia.org/w/api.php?'+params,'search'));
        choices.push(...(result.query?.pages ?? []).flatMap(result=>commonsCandidate(result) ?? []));
      } catch { stats.failures++; }
    }
    const score = image => {
      const direct=visualScore(topic,image.subject ?? image.caption);
      if (direct) return 20+direct+Number(signals.leads.has(image.asset));
      return !item.hasReviewedCover && contextMatch(signals.context,image) ? 1 : 0;
    };
    const chosen=choices.filter(candidate=>!used.has(candidate.sourceUrl) && score(candidate))
      .sort((a,b)=>score(b)-score(a) || Number(b.mediaType==='photo')-Number(a.mediaType==='photo') || Number(b.provider==='official')-Number(a.provider==='official'))[0];
    if (chosen) outcome.match=score(chosen)===1?'representative':'topic';
    if (!chosen) {
      entries.set(key,{at:Date.now()});
      outcome.result='no-relevant-permitted-image';
      continue;
    }
    try {
      if (performance.now()+19_500>=deadline) { outcome.result='time-budget'; continue; }
      stats.requests++; stats.downloads++;
      const bytes=await download(chosen.asset,{headers,redirect:'error'});
      stats.bytes+=bytes.length;
      await localWebp(bytes,directory,file);
      const result=await readFile(new URL(file,directory));
      if (result.length>450_000) throw new Error('optimized image exceeds storage budget');
      const digest=hash(result);
      await mkdir(storage,{recursive:true});
      await copyFile(new URL(file,directory),new URL(digest+'.webp',storage));
      const image={sourceUrl:chosen.sourceUrl,credit:chosen.credit,license:chosen.license,licenseUrl:chosen.licenseUrl,
        altText:{tr:chosen.caption,en:chosen.caption},mediaType:chosen.mediaType,approvedLocal:true,
        licenseVerificationStatus:'verified',resized:true,representative:chosen.representative || chosen.provider!=='official'};
      entries.set(key,{at:Date.now(),image,digest});
      used.add(image.sourceUrl);
      selected.set(item.id,{...image,file});
      Object.assign(outcome,{result:chosen.provider,sourceUrl:image.sourceUrl,caption:chosen.caption,bytes:result.length});
    } catch { stats.failures++; outcome.result='download-or-encoding-failed'; }
  }
  const recent=[...entries].sort((a,b)=>b[1].at-a[1].at).slice(0,24);
  try {
    const kept=new Set(recent.map(([,entry])=>entry.digest+'.webp'));
    for (const name of await readdir(storage).catch(()=>[])) {
      if (/^[a-f0-9]{64}\.webp$/.test(name) && !kept.has(name) && (await stat(new URL(name,storage))).isFile()) {
        await rm(new URL(name,storage),{force:true});
      }
    }
    await save(cacheName,{entries:Object.fromEntries(recent)});
  } catch { stats.failures++; }
  stats.elapsedMs=Math.round(performance.now()-started);
  return {selected,stats};
}
