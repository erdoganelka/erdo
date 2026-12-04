import { readFileSync } from 'node:fs';

const channels = new Map([
  ['Microsoft', '@Microsoft'], ['Google', '@Google'], ['NVIDIA', '@NVIDIA'],
  ['OpenAI', '@OpenAI'], ['Apple', '@Apple'], ['AWS', '@amazonwebservices'], ['Cloudflare', '@Cloudflare']
]);

export function mediaAsset(value) {
  return typeof value === 'string' && /^\/portal\/[a-z0-9-]+\.(jpg|webp|png|svg)$/.test(value);
}

function httpsUrl(value) {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === 'https:' && !url.username && !url.password;
}

export function approvedMedia(record, localReview = false) {
  return (record.media ?? []).filter(item =>
    (['first-party', 'verified'].includes(item.licenseVerificationStatus) ||
      (localReview && item.localReview && item.licenseVerificationStatus === 'pending-review')) &&
    item.credit && item.license && httpsUrl(item.sourceUrl) && item.altText?.tr && item.altText?.en);
}

export function embedSource(value) {
  if (!httpsUrl(value)) return null;
  const url = new URL(value);
  if ((url.origin === 'https://www.youtube-nocookie.com' && /^\/embed\/[\w-]{11}$/.test(url.pathname)) ||
      (url.origin === 'https://player.vimeo.com' && /^\/video\/\d+$/.test(url.pathname))) return url.origin + url.pathname;
  return null;
}

export function officialVideos(root, catalog = 'content/videos.json') {
  const { schemaVersion, videos } = JSON.parse(readFileSync(new URL(catalog, root), 'utf8'));
  if (schemaVersion !== 1 || !Array.isArray(videos)) throw new Error('Invalid official video collection.');
  const ids = new Set();
  const assets = new Set();
  for (const item of videos) {
    const embed = embedSource(item.videoEmbedUrl);
    const expectedOwner = channels.get(item.publisher);
    const reference = embed?.split('/').at(-1);
    const thumbnail = item.thumbnail;
    if (item.provider !== 'youtube' || !embed?.startsWith('https://www.youtube-nocookie.com/') ||
        typeof item.id !== 'string' || !/^[a-z0-9-]+$/.test(item.id) || ids.has(item.id) || assets.has(reference) ||
        !expectedOwner || item.channelUrl !== 'https://www.youtube.com/' + expectedOwner ||
        item.sourceUrl !== 'https://www.youtube.com/watch?v=' + reference ||
        !item.license || item.licenseVerificationStatus !== 'verified' ||
        !item.title?.tr || !item.title?.en || !Number.isFinite(Date.parse(item.publishedAt)) ||
        (item.durationSeconds != null && (!Number.isInteger(item.durationSeconds) || item.durationSeconds <= 0)) ||
        approvedMedia({ media: thumbnail ? [thumbnail] : [] }).length !== 1 || !mediaAsset(thumbnail.imageUrl)) {
      throw new Error('Invalid official video record.');
    }
    ids.add(item.id);
    assets.add(reference);
  }
  return [...videos].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}
