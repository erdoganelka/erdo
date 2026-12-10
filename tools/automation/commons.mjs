import { createHash } from 'node:crypto';
import { requestClient } from '../news-fetch.mjs';
import { localWebp } from './local-webp.mjs';

const cc = /^https:\/\/creativecommons\.org\/licenses\/by\/(2\.0|2\.5|3\.0|4\.0)\/$/;
const zero = 'https://creativecommons.org/publicdomain/zero/1.0/';
const text = value => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim().slice(0,200);
const cleanHost = (url, host) => URL.canParse(url) && new URL(url).origin === 'https://' + host &&
  !new URL(url).username && !new URL(url).password;

const queries = {
  mobile: ['smartphone', 'mobile phone'], ev: ['electric vehicle charging', 'charging station'],
  gaming: ['video game controller', 'game console'], hardware: ['graphics card', 'computer hardware'],
  ai: ['data center server', 'server racks'], cloud: ['data center server', 'server racks'],
  security: ['server rack', 'network hardware'], science: ['space telescope', 'research laboratory'],
  software: ['computer workstation', 'personal computer'], oss: ['computer workstation', 'personal computer']
};
const subject = /\b(?:iPhone \d+(?: Pro Max| Pro| Plus| mini)?|Pixel \d+(?: Pro)?|Galaxy S\d+(?: Ultra)?|RTX \d{4}(?: Ti)?|PlayStation \d|Xbox Series [XS]|Tesla Model [3SXY]|Nintendo Switch(?: 2)?)\b/i;

export function imageTerms(item) {
  const title = item.sourceHeadline ?? item.title?.en ?? '';
  const exact = title.match(subject)?.[0];
  if (/iphone/i.test(title) && /case|techwoven|kılıf/i.test(title)) return [...new Set([exact ? exact + ' case' : 'iPhone case','iPhone case','iPhone MagSafe case'])].slice(0,2);
  if (/starlink/i.test(title)) return [/\bmini\b/i.test(title) ? 'Starlink Mini' : 'Starlink antenna','Starlink dish'];
  if (/wolverine/i.test(title)) return ['Marvel Wolverine game','PlayStation 5'];
  if (/\bqwen\b|\bqwen\d/i.test(title)) return ['Qwen logo','Alibaba Cloud'];
  if (/helldivers\s*2/i.test(title)) return ['Helldivers 2 cosplay','Helldivers cosplay'];
  if (/\bgemini\b/i.test(title)) return ['Google Gemini logo','Google data center'];
  if (/semiconductor|chip manufacturing|manufacturing needs you/i.test(title)) return ['semiconductor wafer','semiconductor fabrication'];
  if (/\bbigquery\b/i.test(title)) return ['Google Cloud data center','Google data center'];
  if (/\broman space telescope\b/i.test(title)) return ['Roman Space Telescope','Nancy Grace Roman Space Telescope'];
  if (/\bgalaxy\b/i.test(title)) return [exact??'Samsung Galaxy smartphone','Samsung Galaxy'];
  return [...new Set([exact,...(queries[item.category] ?? [])].filter(Boolean))].slice(0,2);
}

export function commonsLicense(info) {
  const m = info?.extmetadata;
  const rawLicense = m?.LicenseUrl?.value?.trim().replace(/^http:/, 'https:').replace(/\/?$/, '/');
  const version = cc.exec(rawLicense ?? '')?.[1];
  const credit = text(m?.Artist?.value);
  const label = m?.LicenseShortName?.value;
  const isZero = rawLicense?.startsWith(zero) && /^CC0(?: 1.0)?$/.test(label ?? '');
  if (!(isZero || (version && label?.startsWith('CC BY '))) || !credit || /unknown|anonymous|^see /i.test(credit) ||
      text(m?.Restrictions?.value) || text(m?.Permission?.value)) return null;
  const sourceUrl = info.descriptionurl;
  if (!cleanHost(sourceUrl,'commons.wikimedia.org') || !new URL(sourceUrl).pathname.startsWith('/wiki/File:')) return null;
  return { sourceUrl, credit, license: isZero ? 'CC0 1.0' : 'CC BY ' + version, licenseUrl: isZero ? zero : rawLicense };
}

export async function commonsMedia(items, directory, excluded = [], {
  request = requestClient({ requests: 12, retries: 0, timeout: 6000, maxBytes: 1_500_000, binary: true }),
  optimize = localWebp
} = {}) {
  const selected = new Map(), used = new Set(excluded);
  const stats = { searches:0, downloadRequests:0, downloads:0 };
  for (const item of items.slice(0,3)) {
    for (const term of imageTerms(item)) {
      try {
        const url = new URL('https://commons.wikimedia.org/w/api.php');
        for (const [key,value] of Object.entries({ action:'query', generator:'search', gsrnamespace:'6', gsrlimit:'6',
          gsrsearch:term + ' filetype:bitmap', prop:'imageinfo', iiprop:'url|mime|extmetadata', iiurlwidth:'960',
          iiextmetadatafilter:'Artist|LicenseUrl|LicenseShortName|Restrictions|Permission', format:'json', formatversion:'2' })) url.searchParams.set(key,value);
        const headers = { 'User-Agent':'ErdoganOzdemirEditorial/1.0 (https://erdoganozdemir.com/contact.html)' };
        stats.searches++;
        const response = JSON.parse(await request(url, { headers, redirect:'error' }));
        const found = (response.query?.pages ?? []).sort((a,b)=>a.index-b.index).map(page => {
          const info = page.imageinfo?.[0];
          const license = commonsLicense(info);
          const words = term.toLowerCase().split(/\s+/);
          if (!license || used.has(license.sourceUrl) ||
              !['upload.wikimedia.org','thumb.wikimedia.org'].some(host => cleanHost(info.thumburl,host)) ||
              !['image/jpeg','image/png'].includes(info.mime) || !words.every(word => page.title.toLowerCase().includes(word))) return null;
          return { info, license };
        }).find(Boolean);
        if (!found) continue;
        stats.downloadRequests++;
        const bytes = await request(found.info.thumburl,{headers,redirect:'error'});
        const file = item.id + '-' + Number.parseInt(createHash('sha256').update(found.license.sourceUrl).digest('hex').slice(0,10),16) + '.webp';
        const sizes = await optimize(bytes,directory,file,true);
        used.add(found.license.sourceUrl);
        selected.set(item.id,{ ...found.license,...sizes,file,representative:true,transformed:true,
          altText:{tr:'Konuyu temsil eden fotoğraf',en:'Representative photograph of the subject'} });
        stats.downloads++;
        break;
      } catch {
        // The second query or next provider can still yield a usable visual.
      }
    }
  }
  return { selected,stats };
}

export function validCommonsCredit(image, source) {
  return source?.origin === 'https://commons.wikimedia.org' && source.pathname.startsWith('/wiki/File:') &&
    ((cc.test(image.licenseUrl ?? '') && image.license === 'CC BY ' + cc.exec(image.licenseUrl)?.[1]) ||
      (image.licenseUrl === zero && image.license === 'CC0 1.0')) &&
    Boolean(image.credit) && image.transformed === true;
}
