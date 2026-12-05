import { mkdir, writeFile } from 'node:fs/promises';

const layouts = {
  crypto: ['#b4dcff','<path d="M840 95l124 48v93c0 84-52 135-124 165-72-30-124-81-124-165v-93z"/><path d="M780 236l44 44 77-93"/>'],
  cloud: ['#96e3d3','<rect x="690" y="114" width="316" height="72" rx="14"/><rect x="690" y="206" width="316" height="72" rx="14"/><rect x="690" y="298" width="316" height="72" rx="14"/><path d="M731 150h20m-20 92h20m-20 92h20m50-184h150m-150 92h150m-150 92h150"/>'],
  ai: ['#c9b5ff','<path d="M735 135l108 97 110-97M735 335l108-103 110 103"/><circle cx="735" cy="135" r="35"/><circle cx="953" cy="135" r="35"/><circle cx="843" cy="232" r="50"/><circle cx="735" cy="335" r="35"/><circle cx="953" cy="335" r="35"/>'],
  code: ['#ffc696','<rect x="690" y="124" width="316" height="245" rx="18"/><path d="M690 184h316m-219 59-43 28 43 28m123-56 43 28-43 28m-44-85-35 113"/>']
};
const labels = {
  crypto:['Kalkan ve do\u011frulama i\u015fareti','Shield and verification mark'],
  cloud:['Sunucu raf\u0131 \u00e7izimi','Server rack diagram'],
  ai:['Birbirine ba\u011fl\u0131 d\u00fc\u011f\u00fcmler','Interconnected nodes'],
  code:['Kaynak kodu penceresi','Source code window']
};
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
  const topic = (item.title.en+' '+item.evidence).toLowerCase();
  const kind = /quantum|cryptograph|authenticat|security|vulnerabil/.test(topic) ? 'crypto'
    : /cloud|database|server|storage|infrastructure/.test(topic) ? 'cloud'
    : /\bai\b|model|inference|neural/.test(topic) ? 'ai' : 'code';
  const [color,art] = layouts[kind];
  const clean = s => String(s).replace(/[<>&"'\p{C}]/gu,' ').trim().slice(0,96);
  const chunks = clean(draft.titleEn).match(/.{1,29}(?:\s|$)|\S{1,29}/gu)?.slice(0,4) ?? [];
  if (!chunks.length) return null;
  const lines = chunks.map((part,i)=>'<text x="66" y="'+(195+57*i)+'">'+part.trim()+'</text>').join('');
  const xml = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 540">'+
    '<rect width="1120" height="540" rx="28" fill="#162133"/><rect x="64" y="75" width="95" height="5" fill="'+color+'"/>'+
    '<g fill="#f3f7ff" font-size="39" font-family="sans-serif">'+lines+'</g>'+
    '<g fill="none" stroke="'+color+'" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">'+art+'</g></svg>';
  if (!safeEditorialSvg(xml)) return null;
  const file = item.id+'-0.svg';
  await mkdir(directory,{recursive:true});
  await writeFile(new URL(file,directory),xml+'\n');
  return { file, approvedLocal:true, mediaType:'editorial-illustration',
    sourceUrl:'https://erdoganozdemir.com/news/source-'+item.id+'/',
    credit:'Erdogan Ozdemir \u00b7 Original editorial illustration',license:'First-party editorial illustration',
    altText:{tr:labels[kind][0]+': '+draft.titleTr,en:labels[kind][1]+': '+draft.titleEn} };
}
