import { createHash } from 'node:crypto';
import { requestClient } from '../news-fetch.mjs';
import { readJson, save, state } from './state.mjs';
import { localWebp } from './local-webp.mjs';

const topics = {
  ai: ['computer processor circuit board', /\b(?:processor|microchip|circuit board)\b/i, 'Devre kart\u0131nda bir i\u015flemci'],
  cloud: ['server racks data center', /\b(?:server racks?|server cabinets?|data cent(?:er|re))\b/i, 'Veri merkezinde sunucu kabinleri'],
  security: ['ethernet network switch cables', /\b(?:network switch|ethernet cables?|patch panel)\b/i, 'A\u011f ekipman\u0131 ve ba\u011flant\u0131 kablolar\u0131'],
  oss: ['source code computer screen', /\b(?:source code|programming code|coding)\b/i, 'Ekranda kaynak kodu'],
  guides: ['computer hardware circuit board', /\b(?:circuit board|motherboard)\b/i, 'Bir bilgisayar devre kart\u0131']
};

function photoRecord(photo, topic) {
  if (!Number.isSafeInteger(photo.id) || photo.width < 1100 || photo.height <= 0 ||
      photo.width / photo.height < 1.35 || photo.width / photo.height > 2.6 ||
      typeof photo.alt !== 'string' || !topic[1].test(photo.alt) ||
      typeof photo.photographer !== 'string' || !photo.photographer.trim() ||
      !URL.canParse(photo.url) || !URL.canParse(photo.src?.original)) return null;
  const source = new URL(photo.url);
  const image = new URL(photo.src.original);
  if (source.origin !== 'https://www.pexels.com' || !source.pathname.startsWith('/photo/') ||
      image.origin !== 'https://images.pexels.com' || !image.pathname.startsWith('/photos/'+photo.id+'/') ||
      source.username || source.password || image.username || image.password) return null;
  return { id:photo.id, source:source.origin+source.pathname, image:image.origin+image.pathname,
    author:photo.photographer.trim().slice(0,100), alt:photo.alt.trim().slice(0,240) };
}

export async function pexelsMedia(jobs, key, { limit = 3, excluded = [] } = {}) {
  const stats = { requests:0, cacheHits:0, downloadRequests:0, downloads:0, failures:0, responses:[] };
  const selected = new Map();
  if (!key || !jobs.length) return {selected,stats};
  const request = requestClient({requests:limit,retries:0,timeout:8000,maxBytes:180000,onResponse:response=>{
    const metrics=Object.fromEntries(['limit','remaining','reset'].flatMap(name=>{
      const value=response.headers.get('x-ratelimit-'+name);
      return /^\d+$/.test(value??'')?[[name,Number(value)]]:[];
    }));
    stats.responses.push({status:response.status,...metrics});
  }});
  const download=requestClient({requests:limit,retries:0,timeout:8000,maxBytes:3_000_000,binary:true});
  const used = new Set(excluded);
  const directory = new URL('review-media/',state);
  for (const job of jobs.slice(0,limit)) {
    const topic=topics[job.mediaTopic??job.category];
    if (!topic) continue;
    try {
      const cacheName='pexels-cache-'+createHash('sha256').update(topic[0]).digest('hex').slice(0,16)+'.json';
      let {at,hits}=await readJson(state,cacheName,{});
      if (!Array.isArray(hits) || !Number.isFinite(at) || Date.now()-at >= 86_400_000) {
        const params=new URLSearchParams({query:topic[0],orientation:'landscape',per_page:'10'});
        stats.requests++;
        const response=JSON.parse(await request('https://api.pexels.com/v1/search?'+params,{
          headers:{Authorization:key},redirect:'error'
        }));
        stats.results=(stats.results??0)+(response.photos?.length??0);
        hits=(response.photos??[]).map(photo=>photoRecord(photo,topic)).filter(Boolean);
        await save(cacheName,{at:Date.now(),hits});
      } else stats.cacheHits++;
      stats.relevant=(stats.relevant??0)+hits.length;
      const photo=hits.find(item=>!used.has(item.source));
      if (!photo) continue;
      const url=new URL(photo.image);
      if (url.origin!=='https://images.pexels.com' || !url.pathname.startsWith('/photos/'+photo.id+'/')) continue;
      url.search=new URLSearchParams({auto:'compress',cs:'tinysrgb',w:'1280'});
      stats.downloadRequests++;
      const bytes=await download(url.href,{redirect:'error'});
      const file=job.id+'-'+photo.id+'.webp';
      const variants=await localWebp(bytes,directory,file,true);
      stats.downloads++;
      used.add(photo.source);
      selected.set(job.id,{file,...variants,sourceUrl:photo.source,credit:photo.author+' / Pexels',
        license:'Pexels License',licenseUrl:'https://www.pexels.com/license/',
        altText:{tr:topic[2],en:photo.alt},mediaType:'editorial-illustration'});
    } catch (error) {
      stats.failures++;
      if (/^HTTP (401|403|429)$/.test(error.message)) break;
    }
  }
  return {selected,stats};
}
