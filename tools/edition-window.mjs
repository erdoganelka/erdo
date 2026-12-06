import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { scheduledEdition } from '../scheduler/window.mjs';

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_EVENT_NAME, GITHUB_OUTPUT, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_TOKEN,
    SCHEDULED_TRIGGER_AT, COLLECTION_SCOPE } = process.env;
  const window = SCHEDULED_TRIGGER_AT ? scheduledEdition(SCHEDULED_TRIGGER_AT) : null;
  if (SCHEDULED_TRIGGER_AT && !window) {
    console.log('Invalid scheduled trigger time or execution outside the two-hour recovery window.');
  } else if (GITHUB_EVENT_NAME === 'workflow_dispatch') {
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
      const execution = { trigger: window ? 'cloudflare-cron' : GITHUB_EVENT_NAME,
        ...(window ? { triggerTime: SCHEDULED_TRIGGER_AT } : {}), startedAt: new Date().toISOString(), ...window };
      await mkdir('.wrangler/edition', { recursive: true });
      await writeFile('.wrangler/edition/claim.json', JSON.stringify(execution));
      await appendFile(GITHUB_OUTPUT, 'key=' + key + '\nscope=' +
        (window?.scope ?? (COLLECTION_SCOPE === 'all' ? 'all' : 'core')) + '\n');
      console.log(JSON.stringify(execution));
    }
  }
}
