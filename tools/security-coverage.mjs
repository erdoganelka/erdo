const dayMs = 86400000;
const utcDay = ms => new Date(ms).toISOString().slice(0, 10);

export function securitySeries(records, key, asOf, days, completeFrom, completeThrough) {
  const counts = new Map();
  for (const record of records) {
    const date = key(record)?.slice(0, 10);
    if (date) counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  const end = Date.parse(utcDay(Date.parse(asOf)));
  return Array.from({length: days}, (_, index) => {
    const start = end - (days - 1 - index) * dayMs;
    const date = utcDay(start);
    const complete = start >= Date.parse(completeFrom) && start + dayMs <= Date.parse(completeThrough);
    return {date, count: counts.get(date) ?? (complete ? 0 : null), complete};
  });
}

export function securityFreshness(snapshot) {
  const s = snapshot.sources;
  const successful = [s.nvdChecked ?? s.nvd, s.kevChecked, s.epssChecked].filter(value=>Number.isFinite(Date.parse(value))).sort().at(-1);
  return {successful, attempted:snapshot.lastAttempt ?? snapshot.lastFailure?.at ?? successful,
    watermark:s.nvdCursor, sourceTimes:[s.nvdChecked ?? s.nvd, s.kevChecked, s.epssChecked ?? s.epss]};
}
