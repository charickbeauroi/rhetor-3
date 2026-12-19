export const DAY = 86_400_000;

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function endOfToday(now = Date.now()): number {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

export function formatRelative(ts: number, now = Date.now()): string {
  const diff = ts - now;
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 60) return mins >= 0 ? `dans ${mins} min` : `il y a ${-mins} min`;
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return hours >= 0 ? `dans ${hours} h` : `il y a ${-hours} h`;
  const days = Math.round(hours / 24);
  return days >= 0 ? `dans ${days} j` : `il y a ${-days} j`;
}
