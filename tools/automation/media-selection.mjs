import { approvedMedia, mediaAsset } from '../media.mjs';
import { requestClient } from '../news-fetch.mjs';
import { readJson, repo } from './state.mjs';
import { existsSync } from 'node:fs';

export async function mediaSelection(jobs, approved, usePexels) {
  const { records } = await readJson(repo,'content/media-candidates.json',{records:[]});
  const results = jobs.map(job => {
    const matches = approvedMedia({media:records.filter(item=>item.articleId===job.id &&
      ['official-reusable','open-license'].includes(item.origin))})
      .filter(item=>mediaAsset(item.imageUrl)&&existsSync(new URL(item.imageUrl.slice(1),repo)))
      .sort((a,b)=>Number(b.origin==='official-reusable')-Number(a.origin==='official-reusable'));
    if (matches[0]) return {...matches[0],articleId:job.id};
    const illustration=approved.filter(story=>story.category===job.category)
      .flatMap(story=>approvedMedia(story)).find(item=>item.mediaType==='editorial-illustration' && mediaAsset(item.imageUrl));
    return illustration ? {...illustration,articleId:job.id,thematic:true}
      : {articleId:job.id,mediaType:'editorial-illustration',imageUrl:'/portal/category-'+job.category+'.svg',
        sourceUrl:'https://erdoganozdemir.com/',credit:'Erdogan Ozdemir',attribution:'Erdogan Ozdemir',
        license:'Original editorial SVG · project use',licenseVerificationStatus:'first-party',
        altText:{tr:'Kategoriye ait temsili illüstrasyon',en:'Thematic category illustration'},thematic:true};
  });
  let requests=0;
  let matches=0;
  let failures=0;
  const targets=jobs.filter(job=>results.find(item=>item.articleId===job.id)?.thematic).slice(0,3);
  const configured=usePexels && Boolean(process.env.PEXELS_API_KEY);
  const request=requestClient({requests:3,retries:0,timeout:8000,maxBytes:200000});
  for (const target of configured ? targets : []) {
    try {
      const terms={ai:'computer processor',security:'network security',cloud:'data center',oss:'computer code',guides:'technology'};
      const url=new URL('https://api.pexels.com/v1/search');
      url.searchParams.set('query',terms[target.category]??'technology');
      url.searchParams.set('per_page','1');
      requests += 1;
      const {photos}=JSON.parse(await request(url.href,{headers:{Authorization:process.env.PEXELS_API_KEY},redirect:'error'}));
      const photo=photos[0];
      if (photo && /^https:\/\/www\.pexels\.com\//.test(photo.url) && photo.photographer) {
        matches += 1;
        results.find(item=>item.articleId===target.id).reviewCandidate={
          sourceUrl:photo.url,credit:photo.photographer,attribution:photo.photographer+' / Pexels',
          license:'Pexels License and API terms',licenseVerificationStatus:'pending-review',
          altText:{tr:null,en:photo.alt||null},mediaType:'thematic-photo',articleId:target.id
        };
      }
    } catch { failures += 1; }
  }
  return {selected:results,pexels:configured ? 'configured' : 'not-configured',requests,matches,failures};
}
