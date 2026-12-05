
import { setTimeout as delay } from 'node:timers/promises';
import { applyPublication } from './automation/edition.mjs';
import { readJson, state } from './automation/state.mjs';

const [action, expected] = process.argv.slice(2);
if (action === 'apply') {
  const manifest = await applyPublication();
  console.log('Prepared locally: ' + manifest.slugs.join(', '));
} else if (action === 'verify' || action === 'verify-baseline') {
  if (!/^[a-f0-9]{40}$/.test(expected ?? '')) throw new Error('An exact commit SHA is required.');
  const manifest = action === 'verify' ? await readJson(state,'validated-publication.json') : null;
  const origin = 'https://erdoganozdemir.com';
  const fetchLive = async path => {
    const response = await fetch(origin+path+'?publication='+expected, { redirect:'error', signal:AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Unexpected public HTTP status.');
    return response;
  };
  let ready = false;
  for (let attempt=0; attempt<(manifest?18:1); attempt++) {
    try {
      const html = await (await fetchLive('/')).text();
      ready = html.includes('name="portal-build-commit" content="'+expected+'"');
      if (ready) break;
    } catch {}
    if (manifest && attempt<17) await delay(10000);
  }
  if (!ready) throw new Error('Live commit mismatch. Stop publication; inspect Workers Builds and the last valid deployment.');
  for (const slug of manifest?.slugs ?? []) {
    if (!/^source-[a-f0-9]{16}$/.test(slug)) throw new Error('Invalid publication slug.');
    const html = await (await fetchLive('/news/'+slug+'/')).text();
    if (!html.includes('rel="canonical" href="'+origin+'/news/'+slug+'/') ||
        !html.includes('class="article-copy"')) throw new Error('Published article is incomplete.');
  }
  for (const image of manifest?.media ?? []) {
    if (!/^portal\/news-[a-f0-9]{16}-\d+(?:-small)?\.webp$/.test(image.path)) throw new Error('Invalid image path.');
    if (!(await fetchLive('/'+image.path)).headers.get('content-type')?.startsWith('image/webp')) {
      throw new Error('Published image is unavailable.');
    }
  }
  console.log('Live Worker matches ' + expected);
} else {
  throw new Error('Unknown publication command.');
}
