import { createHash } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { requestClient } from '../news-fetch.mjs';
import { readJson, save, state } from './state.mjs';

import { localWebp } from './local-webp.mjs';
const topics = {
  ai: ['artificial intelligence technology', 'Yapay zeka temali gorsel', 'Artificial intelligence themed image'],
  security: ['cyber security network', 'Ag guvenligi temali gorsel', 'Network security themed image'],
  cloud: ['data center servers', 'Veri merkezi temali gorsel', 'Data center themed image'],
  oss: ['software development', 'Yazilim gelistirme temali gorsel', 'Software development themed image'],
  guides: ['computer technology', 'Bilgisayar teknolojisi temali gorsel', 'Computer technology themed image']
};

function validUrl(value, hosts, prefix) {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== 'https:' || !hosts.includes(url.hostname) || url.port || url.username ||
      url.password || url.search || url.hash || !url.pathname.startsWith(prefix)) return null;
  return url.href;
}

const relevance = {
  ai: /\b(ai|artificial intelligence|machine learning)\b/i,
  security: /\b(cybersecurity|cyber security|network security|firewall)\b/i,
  cloud: /\b(data cent(?:er|re)|server|server room|data storage)\b/i,
  oss: /\b(programming|coding|software development|source code)\b/i,
  guides: /\b(programming|coding|computer technology|computer hardware)\b/i
};

export async function pixabayMedia(jobs, key, { requireRelevance = false, excludedIds = [] } = {}) {
  const stats = { requests: 0, cacheHits: 0, downloadRequests: 0, downloads: 0, failures: 0 };
  const selected = new Map();
  if (!key || !jobs.length) return { selected, stats };
  const directory = new URL('review-media/', state);
  const search = requestClient({ requests: 3, retries: 0, timeout: 8000, maxBytes: 80000,
    onResponse: response => {
      const limit = response.headers.get('x-ratelimit-limit');
      (stats.responses ??= []).push({ status: response.status, limit: /^\d+$/.test(limit ?? '') ? Number(limit) : null });
    }
  });
  const download = requestClient({ requests: 3, retries: 0, timeout: 8000, maxBytes: 2_000_000, binary: true });
  await mkdir(directory, { recursive: true });
  const used = new Set(excludedIds);
  for (const job of jobs.slice(0, 3)) {
    const topic = job.mediaTopic ?? job.category;
    const [query, tr, en] = topics[topic] ?? topics.guides;
    const cacheFile = 'pixabay-cache-' + createHash('sha256').update(query).digest('hex').slice(0,16) + '.json';
    try {
      let { at, hits } = await readJson(state, cacheFile, {});
      if (!Number.isFinite(at) || Date.now() - at >= 86_400_000 || !Array.isArray(hits)) {
        const params = new URLSearchParams({ key, q: query, image_type: 'photo', safesearch: 'true', orientation: 'horizontal', per_page: '6' });
        stats.requests++;
        const response = JSON.parse(await search('https://pixabay.com/api/?' + params, { redirect: 'error' }));
        hits = (response.hits ?? []).map(item => ({
          id: item.id,
          source: validUrl(item.pageURL, ['pixabay.com', 'www.pixabay.com'], '/photos/'),
          image: validUrl(item.webformatURL, ['cdn.pixabay.com', 'pixabay.com', 'www.pixabay.com'], '/'),
          author: typeof item.user === 'string' ? item.user.slice(0,100) : null,
          tags: typeof item.tags === 'string' ? item.tags.slice(0,300) : ''
        })).filter(item => Number.isSafeInteger(item.id) && item.source && item.image && item.author);
        await save(cacheFile, { at: Date.now(), hits });
      } else stats.cacheHits++;
      const match = hits.find(item => !used.has(item.id) &&
        (!requireRelevance || relevance[topic]?.test(item.tags ?? '')) &&
        validUrl(item.image, ['cdn.pixabay.com', 'pixabay.com', 'www.pixabay.com'], '/'));
      if (!match) continue;
      used.add(match.id);
      const filename = job.id + '-' + match.id + '.webp';
      stats.downloadRequests++;
      const bytes = await download(match.image, { redirect: 'error' });
      await localWebp(bytes,directory,filename);
      stats.downloads++;
      selected.set(job.id, { file: filename, sourceUrl: match.source, credit: match.author + ' / Pixabay',
        license: 'Pixabay Content License', licenseUrl: 'https://pixabay.com/service/license-summary/',
        licenseVerificationStatus: 'pending-review', altText: { tr, en }, mediaType: 'editorial-illustration',
        ...(requireRelevance ? { relevantTags: match.tags } : {}) });
    } catch (error) {
      stats.failures++;
      if (error.message === 'HTTP 429') break;
    }
  }
  return { selected, stats };
}
