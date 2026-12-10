import { mkdir, writeFile } from 'node:fs/promises';

const layouts = {
  crypto: ['#b4dcff','<path d="M840 95l124 48v93c0 84-52 135-124 165-72-30-124-81-124-165v-93z"/><path d="M780 236l44 44 77-93"/>'],
  cloud: ['#96e3d3','<rect x="690" y="114" width="316" height="72" rx="14"/><rect x="690" y="206" width="316" height="72" rx="14"/><rect x="690" y="298" width="316" height="72" rx="14"/><path d="M731 150h20m-20 92h20m-20 92h20m50-184h150m-150 92h150m-150 92h150"/>'],
  ai: ['#c9b5ff','<path d="M735 135l108 97 110-97M735 335l108-103 110 103"/><circle cx="735" cy="135" r="35"/><circle cx="953" cy="135" r="35"/><circle cx="843" cy="232" r="50"/><circle cx="735" cy="335" r="35"/><circle cx="953" cy="335" r="35"/>'],
  code: ['#ffc696','<rect x="690" y="124" width="316" height="245" rx="18"/><path d="M690 184h316m-219 59-43 28 43 28m123-56 43 28-43 28m-44-85-35 113"/>'],
  mobile:['#91c8ff','<rect x="770" y="80" width="166" height="334" rx="24"/><path d="M790 125h126m-126 242h126m-82 23h36"/><circle cx="851" cy="207" r="40"/><path d="M810 291h82"/>'],
  gaming:['#d1b8ff','<path d="M716 287l38-92q19-42 70-24h54q56-22 78 24l41 92q13 49-35 46l-65-43h-91l-65 43q-48 3-25-46z"/><path d="M772 240h65m-33-33v65"/><circle cx="928" cy="236" r="16"/><circle cx="894" cy="260" r="11"/>'],
  hardware:['#98e4d3','<rect x="760" y="156" width="186" height="186" rx="20"/><rect x="810" y="206" width="86" height="86" rx="7"/><path d="M795 112v44m58-44v44m58-44v44m-116 186v44m58-44v44m58-44v44M716 201h44m-44 48h44m-44 48h44m186-96h44m-44 48h44m-44 48h44"/>'],
  ev:['#9bedc2','<path d="M704 293l43-72 65-24h94l62 61 41 15v54H704z"/><circle cx="780" cy="326" r="29"/><circle cx="940" cy="326" r="29"/><path d="M840 217l-27 40h32l-18 39"/>'],
  science:['#cbbdff','<circle cx="848" cy="247" r="89"/><path d="M727 318c-57-45 245-195 274-157s-227 197-274 157z"/><circle cx="957" cy="176" r="12"/><circle cx="757" cy="134" r="9"/>'],
  consumer:['#ffce9c','<rect x="724" y="150" width="270" height="170" rx="15"/><path d="M857 320v47m-58 0h116m-138-91l65-69 32 38 51-47"/>']
};
const labels = {
  crypto:['Kalkan ve do\u011frulama i\u015fareti','Shield and verification mark'],
  cloud:['Sunucu raf\u0131 \u00e7izimi','Server rack diagram'],
  ai:['Birbirine ba\u011fl\u0131 d\u00fc\u011f\u00fcmler','Interconnected nodes'],
  code:['Kaynak kodu penceresi','Source code window'],
  mobile:['Mobil cihaz çizimi','Mobile device illustration'],
  gaming:['Oyun kumandası çizimi','Game controller illustration'],
  hardware:['İşlemci çizimi','Processor illustration'],
  ev:['Elektrikli araç çizimi','Electric vehicle illustration'],
  science:['Yörünge çizimi','Orbital illustration'],
  consumer:['Elektronik ekran çizimi','Display illustration']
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
  const kind = ['mobile','gaming','hardware','ev','science','consumer'].includes(item.category) ? item.category :
    /quantum|cryptograph|authenticat|security|vulnerabil/.test(topic) ? 'crypto'
    : /cloud|database|server|storage|infrastructure/.test(topic) ? 'cloud'
    : /\bai\b|model|inference|neural/.test(topic) ? 'ai' : 'code';
  const [color,art] = layouts[kind];
  const shift=Number.parseInt(item.id.slice(-2),16)%95-47;
  const field='<circle cx="560" cy="265" r="205" fill="'+color+'" opacity=".08"/>'+
    '<circle cx="'+(520+shift)+'" cy="265" r="167" fill="none" stroke="'+color+'" opacity=".18" stroke-width="2"/>'+
    '<path d="M70 411h169l45-45h93m347-202h81l50-50h184" fill="none" stroke="'+color+'" opacity=".35" stroke-width="3"/>';
  const xml = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 540">'+
    '<rect width="1120" height="540" rx="28" fill="#162133"/>'+field+
    '<g transform="translate(-292 10)" fill="none" stroke="'+color+'" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">'+art+'</g></svg>';
  if (!safeEditorialSvg(xml)) return null;
  const file = item.id+'-0.svg';
  await mkdir(directory,{recursive:true});
  await writeFile(new URL(file,directory),xml+'\n');
  return { file, approvedLocal:true, mediaType:'editorial-illustration',
    sourceUrl:'https://erdoganozdemir.com/news/source-'+item.id+'/',
    credit:'Erdogan Ozdemir \u00b7 Original editorial illustration',license:'First-party editorial illustration',
    altText:{tr:labels[kind][0]+': '+draft.titleTr,en:labels[kind][1]+': '+draft.titleEn} };
}
