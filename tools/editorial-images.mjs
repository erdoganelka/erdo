import {reviewedMedia} from './reviewed-media.mjs';
// Reuse only individually reviewed assets. Match the headline, not incidental body mentions.
const commons = 'https://commons.wikimedia.org/wiki/File:';
const cc = 'https://creativecommons.org/';
const entries = [
  ['iphone-16-pro', /\biphone\s+16\s+pro\b/i, 'photo', commons+'IPhone_16_Pro_series.jpg',
    'Jakub CA', 'CC BY 4.0', cc+'licenses/by/4.0/', 'iPhone 16 Pro ve Pro Max', 'iPhone 16 Pro and Pro Max'],
  ['rtx-4090', /\b(?:geforce\s+)?rtx\s*4090\s+founders edition\b/i, 'photo',
    commons+'NVIDIA_RTX_4090_Founders_Edition_-_Nahaufnahme_(ZMASLO).png',
    'ZMASLO', 'CC BY 3.0', cc+'licenses/by/3.0/', 'GeForce RTX 4090 Founders Edition', 'GeForce RTX 4090 Founders Edition'],
  ['playstation-5', /\b(?:playstation\s*5|ps5)\b/i, 'photo',
    commons+'Playstation_5_base_edition_with_controller_(original).jpg',
    'Howardcorn33', 'CC0 1.0', cc+'publicdomain/zero/1.0/', 'Orijinal PlayStation 5 ve DualSense', 'Original PlayStation 5 and DualSense'],
  ['chatgpt', /\bchatgpt\b/i, 'photo', commons+'Smartphone_with_ChatGPT_app_(52917381673).jpg',
    'Jernej Furman', 'CC BY 2.0', cc+'licenses/by/2.0/', 'Telefonda ChatGPT uygulaması (temsili)', 'ChatGPT app on a phone (representative)'],
  ['cloudflare', /\bcloudflare\b/i, 'brand', 'https://www.cloudflare.com/press/press-kit/',
    'Cloudflare', 'Cloudflare press kit · editorial identification', 'https://www.cloudflare.com/trademark/', 'Cloudflare logosu', 'Cloudflare logo']
];

export const editorialImages = entries.map(([id, headline, mediaType, sourceUrl, credit, license, licenseUrl, tr, en]) => ({
  id, headline, mediaType, sourceUrl, credit, license, licenseUrl, altText: { tr, en },
  imageUrl: '/portal/editorial-' + id + '.webp',
  licenseVerificationStatus: 'verified', approvedLocal: true, resized: true,
  representative: ['playstation-5', 'chatgpt'].includes(id), contain: id === 'playstation-5'
}));


const subjects = {
  gt:/\bGran Turismo\b/i, samsung:/\bSamsung\b/i, perplexity:/\bPerplexity\b/i,
  node:/\bNode\.js\b/i, aws:/\b(?:AWS|Amazon Web Services)\b/i, ms:/\bMicrosoft\b/i,
  openai:/\bOpenAI\b/i, phone:/\bOpenAI\b/i,
  ps:/\bDualSense\b/i, au:/\bAustralia(?:n)?\b/i, cool:/\b(?:data cent(?:er|re) cooling|cooling towers?)\b/i
};
editorialImages.push(...reviewedMedia.map(x=>({...x,headline:subjects[x.id]})));

function matches(story, image) {
  const headline = [story.sourceHeadline, story.title?.en, story.title?.tr].filter(Boolean).join(' ');
  if(image.id==='au')return image.headline.test(headline) && /\bOpenAI\b/i.test(headline+' '+story.sourceName);
  if (image.id === "cloudflare" && /^Cloudflare\b/i.test(story.sourceName)) return true;
  if (!image.headline.test(headline) && !(image.id in subjects && !["cool","ps"].includes(image.id) && image.headline.test(story.sourceName||""))) return false;
  if (image.id === 'cloudflare' && !/^cloudflare\b/i.test(story.sourceName ?? '') &&
      ![story.sourceHeadline, story.title?.en, story.title?.tr].some(title => /^cloudflare\b/i.test(title ?? ''))) return false;
  if (image.id === 'playstation-5' && /\b(?:pro|slim|psvr|portal)\b/i.test(headline)) return false;
  if (image.id === 'rtx-4090' && /\b(?:4090d|mobile|laptop)\b/i.test(headline)) return false;
  return true;
}

export function editorialImageOptions(story) {
  const rank=x=>x.id==='au'?4:x.mediaType==='brand'?2:x.representative?1:3;
  return editorialImages.filter(image=>matches(story,image)).sort((a,b)=>rank(b)-rank(a));
}

// Existing stock queries are category-based. Only spend a request when the
// article headline explicitly mentions what those queries can depict.
const stockSubjects = {
  ai: /\b(?:microchips?|processors?|circuit boards?)\b/i,
  cloud: /\b(?:data cent(?:er|re)s?|server (?:rooms?|racks?|cabinets?))\b/i,
  security: /\b(?:ethernet|network switches?|patch panels?)\b/i,
  oss: /\b(?:source code|programming)\b/i,
  guides: /\b(?:motherboards?|circuit boards?)\b/i
};

export function stockSubjectMatches(story) {
  return stockSubjects[story.category]?.test(story.sourceHeadline ?? story.title?.en ?? '') ?? false;
}
