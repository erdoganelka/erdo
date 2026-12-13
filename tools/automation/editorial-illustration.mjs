import { mkdir, writeFile } from 'node:fs/promises';

const illustrationPath = /^\/portal\/news-[a-f0-9]{16}-0\.svg$/;

export function safeEditorialSvg(text) {
  return typeof text === 'string' && text.length < 12000 &&
    text.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 540">') &&
    text.trimEnd().endsWith('</svg>') &&
    !/<(?!\/?(?:svg|rect|text|g|path|circle)\b)|\b(?:href|style|on\w+)\s*=|url\s*\(/i.test(text);
}

export function isEditorialSvgPath(path) {
  return illustrationPath.test(path);
}

export async function editorialIllustration(item, draft, directory) {
  if (!/^[a-f0-9]{16}$/.test(item.id) || !draft.titleEn?.trim() || !draft.titleTr?.trim()) return null;
  // Last resort only: text-free interference pattern, no subject claims.
  const seed=parseInt(item.id.slice(0,4),16);
  const art=Array.from({length:32},(_,i)=>'<path d="M0 '+(i*14+30)+' Q320 '+(seed%540+i*5)+' 560 '+(270+i*4-64)+' T1120 '+(520-i*14)+'"/>').join('');
  const xml='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 540"><rect width="1120" height="540" fill="#071525"/><g fill="none" stroke="#60bfdb" stroke-opacity=".45">'+art+'</g></svg>';
  if (!safeEditorialSvg(xml)) return null;
  const file = item.id+'-0.svg';
  await mkdir(directory,{recursive:true});
  await writeFile(new URL(file,directory),xml+'\n');
  return { file, approvedLocal:true, mediaType:'editorial-illustration', headlineFree:true,
    sourceUrl:'https://erdoganozdemir.com/news/source-'+item.id+'/',
    credit:'Erdogan Ozdemir \u00b7 Original editorial illustration',license:'First-party editorial illustration',
    altText:{tr:'Soyut dalga deseni',en:'Abstract wave pattern'} };
}
