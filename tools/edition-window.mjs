import { appendFile, mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { scheduledEdition } from '../scheduler/window.mjs';

export function recoveryState(key, status, artifacts, recovery) {
  const names=artifacts.filter(item=>!item.expired).map(item=>item.name);
  const terminal=['PUBLISHED','RECOVERED','NO_ELIGIBLE_NEWS'].find(result=>names.includes(key+'-'+result));
  if (terminal) return {outcome:terminal};
  if (status!=='completed') return {outcome:'ACTIVE: prior run still owns the edition'};
  const packageName=names.filter(name=>/^validated-edition-\d+$/.test(name))
    .sort((a,b)=>Number(b.split('-').at(-1))-Number(a.split('-').at(-1)))[0];
  if (recovery && packageName) return {outcome:'RECOVERY_PENDING: validated package found',packageName};
  return {outcome:'FAILED_WITH_REASON: prior claim lacks a recoverable package or terminal record; provider budget cannot safely be replayed'};
}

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
    const lookup = async endpoint => {
      const response = await fetch(endpoint, { redirect: 'error', signal: AbortSignal.timeout(10000),
        headers: { Authorization: 'Bearer ' + GITHUB_TOKEN, Accept: 'application/vnd.github+json' } });
      if (!response.ok) throw new Error('Edition artifact lookup failed: HTTP ' + response.status);
      return response.json();
    };
    const {artifacts} = await lookup(url);
    if (!Array.isArray(artifacts)) throw new Error('Invalid edition claim response.');
    if (artifacts.length) {
      const run = artifacts[0]?.workflow_run;
      if (!Number.isSafeInteger(run?.id) || run.head_branch!=='master') throw new Error('Invalid edition claim origin.');
      const previous = await lookup(new URL('runs/'+run.id, new URL(url.origin+url.pathname.replace(/artifacts$/,''))));
      if (previous.path!=='.github/workflows/portal-edition.yml' || previous.event!=='workflow_dispatch' ||
          previous.head_sha!==run.head_sha) throw new Error('Unexpected edition workflow origin.');
      const runArtifacts=await lookup(new URL('runs/'+run.id+'/artifacts?per_page=30',
        new URL(url.origin+url.pathname.replace(/artifacts$/,''))));
      const {outcome,packageName}=recoveryState(key,previous.status,runArtifacts.artifacts,window?.recovery);
      if (packageName) {
        await appendFile(GITHUB_OUTPUT,'recover_run='+run.id+'\nrecover_package='+packageName+'\nrecover_key='+key+'\n');
      }
      console.log(key+' '+outcome);
      await appendFile(process.env.GITHUB_STEP_SUMMARY, key+' '+outcome+'\n');
      if (outcome.startsWith('FAILED_WITH_REASON')) process.exitCode=1;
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
