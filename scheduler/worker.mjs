import { scheduledEdition } from './window.mjs';
import { securityEdition } from './security-window.mjs';

const workflows = 'https://api.github.com/repos/erdoganelka/erdo/actions/workflows/';

export default {
  async scheduled(controller, env) {
    const now = Date.now();
    const record = { event:'editorial_scheduler', scheduledUtc:null, invokedUtc:new Date(now).toISOString(),
      editionKey:null, trigger:null, guard:'skip', skipReason:null, dispatchHttpStatus:null, dispatchResult:'not-attempted' };
    const log = () => console.log(JSON.stringify(record));
    if (!Number.isSafeInteger(controller.scheduledTime) || Math.abs(controller.scheduledTime) > 8.64e15) {
      record.skipReason = 'invalid-scheduled-time';
      log();
      return;
    }
    // The configured trigger's scheduled UTC minute identifies the slot.
    // Cron text is diagnostic metadata and may be formatted differently by the platform.
    const triggerTime = new Date(Math.floor(controller.scheduledTime / 60000) * 60000).toISOString();
    record.scheduledUtc = triggerTime;
    const security = securityEdition(triggerTime, now);
    const window = security ? {key: security, recovery: false} : scheduledEdition(triggerTime,now);
    if (!window) {
      record.skipReason = 'outside-edition-window';
      log();
      return;
    }
    record.editionKey = window.key;
    if (security) record.event = 'security_scheduler';
    record.trigger = window.recovery ? 'recovery' : 'main';
    record.guard = 'pass';
    if (!env.EDITORIAL_DISPATCH_TOKEN) {
      record.skipReason = 'missing-dispatch-secret';
      log();
      throw new Error('Missing editorial dispatch secret.');
    }
    let response;
    try {
      const workflow = security ? 'security-refresh.yml' : 'portal-edition.yml';
      response = await fetch(workflows + workflow + '/dispatches', {
        method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(10000),
        headers: { Authorization: 'Bearer ' + env.EDITORIAL_DISPATCH_TOKEN, Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json', 'User-Agent': 'erdoganozdemir-editorial-scheduler' },
        body: JSON.stringify({ ref: 'master', inputs: {
          scheduled_trigger_at: triggerTime, ...(security ? {publish:true} : {})
        } })
      });
    } catch {
      record.dispatchResult = 'network-error';
      log();
      throw new Error('GitHub dispatch request failed.');
    }
    record.dispatchHttpStatus = response.status;
    record.dispatchResult = response.status === 204 || response.status === 200 ? 'accepted' : 'rejected';
    log();
    await response.body?.cancel().catch(()=>{});
    if (record.dispatchResult === 'rejected') {
      throw new Error('GitHub rejected the editorial dispatch: HTTP ' + response.status);
    }
  }
};
