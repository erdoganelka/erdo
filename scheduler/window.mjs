const hours = [0, 6, 12, 18];

export function scheduledEdition(triggerTime, now = Date.now()) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:(17|47):00\.000Z$/.test(triggerTime ?? '')) return null;
  const trigger = new Date(triggerTime);
  if (!Number.isFinite(+trigger) || trigger.toISOString() !== triggerTime ||
      !hours.includes(trigger.getUTCHours()) || trigger > now) return null;
  const recovery = trigger.getUTCMinutes() === 47;
  trigger.setUTCMinutes(17);
  if (now - trigger > 2 * 3600000) return null;
  return { key: trigger.toISOString().slice(0, 13).replace('T', '-'), scheduledAt: trigger.toISOString(),
    scope: trigger.getUTCHours() % 12 === 0 ? 'all' : 'core', recovery };
}
