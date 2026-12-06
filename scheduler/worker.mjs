import { scheduledEdition } from './window.mjs';

const endpoint = 'https://api.github.com/repos/erdoganelka/erdo/actions/workflows/portal-edition.yml/dispatches';

export default {
  async scheduled(controller, env) {
    const triggerTime = new Date(controller.scheduledTime).toISOString();
    const window = scheduledEdition(triggerTime);
    if (!window || controller.cron !== (window.recovery ? '47' : '17') + ' 0,6,12,18 * * *') {
      console.warn('Ignored unexpected or expired editorial trigger:', triggerTime);
      return;
    }
    if (!env.EDITORIAL_DISPATCH_TOKEN) throw new Error('Missing editorial dispatch secret.');
    const response = await fetch(endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + env.EDITORIAL_DISPATCH_TOKEN, Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json', 'User-Agent': 'erdoganozdemir-editorial-scheduler' },
      body: JSON.stringify({ ref: 'master', inputs: { scheduled_trigger_at: triggerTime } })
    });
    await response.body?.cancel();
    if (response.status !== 204 && response.status !== 200) {
      throw new Error('GitHub rejected the editorial dispatch: HTTP ' + response.status);
    }
    console.log(JSON.stringify({ ...window, triggerTime, status: response.status }));
  }
};
