export function securityEdition(value, now = Date.now()) {
  const time = Date.parse(value);
  if (!Number.isFinite(time) || new Date(time).toISOString() !== value) return null;
  const date = new Date(time);
  const lag = now - time;
  if (date.getUTCMinutes() !== 43 || date.getUTCSeconds() || date.getUTCMilliseconds() ||
      ![2, 8, 14, 20].includes(date.getUTCHours()) || lag < 0 || lag >= 5 * 3600000) return null;
  return value.slice(0, 13);
}
