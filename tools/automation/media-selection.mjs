import { approvedMedia, mediaAsset } from '../media.mjs';
import { pixabayMedia } from './pixabay.mjs';
import { readJson, repo } from './state.mjs';
import { existsSync } from 'node:fs';

export async function mediaSelection(jobs, approved, pixabayKey) {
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
  const { selected, stats } = await pixabayMedia(
    jobs.filter(job => results.find(item => item.articleId === job.id)?.thematic), pixabayKey);
  for (const result of results) result.reviewCandidate = selected.get(result.articleId);
  return { selected: results, stats };
}
