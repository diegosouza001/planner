const pad = (n: number) => String(n).padStart(2, '0');

export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => isoDate(new Date());
export const nowLocal = () => {
  const d = new Date();
  return `${isoDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** "2026-12-10" -> "10/12/2026"; a time part, if present, is appended. */
export function brDate(value?: string | null) {
  if (!value) return '';
  const [date, time] = value.split('T');
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}${time ? ` ${time.slice(0, 5)}` : ''}`;
}

export const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const monthLabel = (month: string) =>
  new Date(`${month}-01T12:00`).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number);
  return isoDate(new Date(y, m - 1 + delta, 1)).slice(0, 7);
}

/**
 * Splits a server date or date-time into the local day and "HH:MM" (empty for a
 * date alone). A value with a zone (Z or an offset) is moved to local time first.
 */
export function localParts(value: string) {
  if (value.length <= 10) return { day: value, time: '' };
  if (/(Z|[+-]\d\d:?\d\d)$/i.test(value)) {
    const d = new Date(value);
    return { day: isoDate(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
  }
  const [day, time = ''] = value.split('T');
  return { day, time: time.slice(0, 5) };
}

/** "Hoje", "Amanhã", or e.g. "sex., 12/12" for a later day. */
export function dayLabel(day: string) {
  const base = new Date(`${today()}T12:00`);
  const diff = Math.round((new Date(`${day}T12:00`).getTime() - base.getTime()) / 86_400_000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Amanhã';
  if (diff === -1) return 'Ontem';
  const d = new Date(`${day}T12:00`);
  return `${d.toLocaleDateString('pt-BR', { weekday: 'short' })}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
}
