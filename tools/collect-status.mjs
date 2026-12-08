import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { requestClient } from './news-fetch.mjs';

import { decode, providers, providerUrl, retainStatus } from '../worker/status-data.mjs';
export { decode, retainStatus } from '../worker/status-data.mjs';

async function collect() {
  const request = requestClient({ requests: providers.length * 2 });
  const checkedAt = new Date().toISOString();
  const results = await Promise.all(providers.map(async provider => {
    try {
      const payload = await request(providerUrl(provider), {
        headers: { Accept: 'application/json', 'User-Agent': 'erdoganozdemir-portal-preview/1.0' }
      });
      return { source: provider.name, ok: true, incidents: decode(provider, JSON.parse(payload)) };
    } catch {
      return { source: provider.name, ok: false, incidents: [] };
    }
  }));
  for (const result of results) console.log(result.source + ': ' + (result.ok ? result.incidents.length + ' records' : 'unavailable'));
  const store = process.env.PORTAL_AUTOMATION_STATE
    ? pathToFileURL(resolve(process.env.PORTAL_AUTOMATION_STATE) + sep)
    : new URL('../.wrangler/', import.meta.url);
  const archive = new URL('portal-status.json', store);
  let previous = {results: []};
  try {
    previous = JSON.parse(await readFile(archive, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    previous = JSON.parse(await readFile(new URL('../content/status-snapshot.json', import.meta.url), 'utf8'));
  }
  const retained = results.map(result => retainStatus(result,
    previous.results.find(item => item.source === result.source), checkedAt, previous.checkedAt));
  await mkdir(store, { recursive: true });
  const temp = new URL('portal-status-' + process.pid + '.tmp', store);
  await writeFile(temp, JSON.stringify({ checkedAt, results: retained }, null, 2) + '\n', { flag: 'wx' });
  await rename(temp, archive);
  if (!results.some(result => result.ok)) process.exitCode = 1;
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) await collect();
