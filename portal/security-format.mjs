export function probabilityLabel(value) {
  const rendered=(value*100).toFixed(value<.01?2:1);
  if(value<1&&Number(rendered)===100) return '>99.9%';
  if(value>0&&Number(rendered)===0) return '<0.01%';
  return rendered+'%';
}

export function freshnessAge(value, now = Date.now()) {
  const age = now - Date.parse(value);
  return Number.isFinite(age) && age >= 0 ? {hours:Math.floor(age / 3600000), stale:age >= 48 * 3600000} : null;
}
