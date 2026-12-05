import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

export function editionWindow(cron, now = new Date()) {
  const match = /^(17|47) (0|6|12|18) \* \* \*$/.exec(cron ?? '');
  if (!match) return null;
  const hour = Number(match[2]);
  const start = new Date(now);
  start.setUTCHours(hour, 17, 0, 0);
  if (start > now) start.setUTCDate(start.getUTCDate() - 1);
  if (now - start > 2 * 3600000) return null;
  return { key: start.toISOString().slice(0, 13).replace('T', '-'), scheduledAt: start.toISOString(),
    scope: hour === 0 || hour === 12 ? 'all' : 'core', recovery: match[1] === '47' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_EVENT_NAME, GITHUB_OUTPUT, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_TOKEN,
    TRIGGER_SCHEDULE, COLLECTION_SCOPE } = process.env;
  const window = GITHUB_EVENT_NAME === 'schedule' ? editionWindow(TRIGGER_SCHEDULE) : null;
  if (GITHUB_EVENT_NAME === 'schedule' && !window) {
    console.log('Scheduled execution outside the two-hour recovery window.');
  } else if (window || GITHUB_EVENT_NAME === 'workflow_dispatch') {
    const key = 'edition-claim-' + (window?.key ?? 'manual-' + GITHUB_RUN_ID);
    const url = new URL('https://api.github.com/repos/' + GITHUB_REPOSITORY + '/actions/artifacts');
    url.searchParams.set('name', key);
    url.searchParams.set('per_page', '1');
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + GITHUB_TOKEN, Accept: 'application/vnd.github+json' } });
    if (!response.ok) throw new Error('Edition claim lookup failed: HTTP ' + response.status);
    const { total_count: count } = await response.json();
    if (!Number.isSafeInteger(count) || count < 0) throw new Error('Invalid edition claim response.');
    if (count) {
      console.log('Edition already claimed: ' + key);
      await appendFile(process.env.GITHUB_STEP_SUMMARY, 'Edition already claimed: ' + key + '\n');
    } else {
      const execution = { trigger: GITHUB_EVENT_NAME, startedAt: new Date().toISOString(), ...window };
      await mkdir('.wrangler/edition', { recursive: true });
      await writeFile('.wrangler/edition/claim.json', JSON.stringify(execution));
      await appendFile(GITHUB_OUTPUT, 'key=' + key + '\nscope=' +
        (window?.scope ?? (COLLECTION_SCOPE === 'all' ? 'all' : 'core')) + '\n');
      console.log(JSON.stringify(execution));
    }
  }
}
