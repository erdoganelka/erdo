
import { setTimeout as delay } from 'node:timers/promises';
import { readFile } from 'node:fs/promises';
import { applyPublication, stageCatalog } from './automation/edition.mjs';
import { duplicate } from './automation/editorial-quality.mjs';
import { fingerprint, readJson, repo, state } from './automation/state.mjs';

const [action, expected] = process.argv.slice(2);
if (action === 'prepare-controlled') {
  const folder = new URL('content/controlled-quantum/', repo);
  const { baseline, article, media } = await readJson(folder, 'edition.json');
  const catalog = await readJson(repo, 'content/approved-news.json');
  if (!duplicate(article, catalog.articles)) {
    if (baseline !== fingerprint(catalog) || Date.now()-Date.parse(article.publishedAt)>7*86400000 ||
        article.editorialApproval?.ownerApproval !== 'approved-controlled-publication') {
      throw new Error('Controlled edition is stale or its approval baseline changed.');
    }
    for (const asset of media) {
      if (!/^portal\/news-b7bcbd75411bbe93-\d+(?:-small)?\.webp$/.test(asset.path) ||
          fingerprint((await readFile(new URL(asset.path.slice('portal/news-'.length),folder))).toString('base64')) !== asset.digest) {
        throw new Error('Controlled illustration failed its integrity check.');
      }
    }
    const manifest = await stageCatalog(catalog,[article],folder);
    console.log('publication-'+manifest.digest);
  }
} else if (action === 'live-sha') {
  const response = await fetch('https://erdoganozdemir.com/?publication-preflight='+Date.now(),{signal:AbortSignal.timeout(10000)});
  const sha = /name="portal-build-commit" content="([a-f0-9]{40})"/.exec(await response.text())?.[1];
  if (!response.ok || !sha) throw new Error('Production SHA unavailable.');
  console.log(sha);
} else if (action === 'apply') {
  const manifest = await applyPublication();
  console.log(manifest.already ? 'already-present' : 'Prepared locally: ' + manifest.slugs.join(', '));
} else if (action === 'verify' || action === 'verify-baseline') {
  if (!/^[a-f0-9]{40}$/.test(expected ?? '')) throw new Error('An exact commit SHA is required.');
  const manifest = action === 'verify' ? await readJson(state,'validated-publication.json') : null;
  const origin = 'https://erdoganozdemir.com';
  const fetchLive = async (path, attempts = 1) => {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      let response;
      try {
        response = await fetch(origin+path+'?publication='+expected, { redirect:'manual', signal:AbortSignal.timeout(10000) });
      } catch (cause) {
        const message = `Public request failed for ${path} after ${attempt} attempt(s): ${cause.cause?.code ?? cause.name}`;
        if (attempt === attempts) {
          throw new Error(message, { cause });
        }
        console.warn(message);
      }
      if (response?.ok) return response;
      if (response) {
        await response.body?.cancel();
        const { status } = response;
        const retryable = [404, 408, 429].includes(status) || status >= 500;
        const message = `Public HTTP ${status} for ${path} after ${attempt} attempt(s).`;
        if (!retryable || attempt === attempts) {
          throw new Error(message);
        }
        console.warn(message);
      }
      await delay(2000);
    }
  };
  let ready = false;
  let buildId;
  for (let attempt=0; attempt<(manifest?18:1); attempt++) {
    try {
      const html = await (await fetchLive('/')).text();
      ready = html.includes('name="portal-build-commit" content="'+expected+'"');
      if (ready) buildId = /name="portal-build-id" content="([a-f0-9-]{36})"/.exec(html)?.[1];
      if (ready) break;
    } catch {}
    if (manifest && attempt<17) await delay(10000);
  }
  if (!ready) throw new Error('Live commit mismatch. Stop publication; inspect Workers Builds and the last valid deployment.');
  const slugs = manifest?.slugs ?? [];
  const indexes = slugs.length ? await Promise.all(['/news/','/sitemap.xml'].map(async path=>
    (await fetchLive(path, 3)).text())) : [];
  for (const slug of slugs) {
    if (!/^source-[a-f0-9]{16}$/.test(slug)) throw new Error('Invalid publication slug.');
    const html = await (await fetchLive('/news/'+slug+'/', 3)).text();
    if (!html.includes('rel="canonical" href="'+origin+'/news/'+slug+'/') ||
        !html.includes('class="article-copy"') ||
        indexes.some(index=>!index.includes('/news/'+slug+'/'))) throw new Error('Published article or its index entry is incomplete.');
  }
  for (const image of manifest?.media ?? []) {
    if (!/^portal\/news-[a-f0-9]{16}-(?:\d+(?:-small)?\.webp|0\.svg)$/.test(image.path)) throw new Error('Invalid image path.');
    const type = image.path.endsWith('.svg') ? 'image/svg+xml' : 'image/webp';
    const response = await fetchLive('/'+image.path, 3);
    await response.body?.cancel();
    if (!response.headers.get('content-type')?.startsWith(type)) {
      throw new Error('Published image is unavailable.');
    }
  }
  console.log('Live Worker matches ' + expected + (buildId ? ' (Cloudflare build ' + buildId + ')' : ''));
} else {
  throw new Error('Unknown publication command.');
}
