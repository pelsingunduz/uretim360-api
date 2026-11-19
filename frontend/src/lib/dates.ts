export function today() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (key: string) => parts.find((p) => p.type === key)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}
export function dayOffset(date: string, offset: number) {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
}
export const number = (value: number) => value.toLocaleString('tr-TR');
export const timestamp = (value: string | null) =>
  value
    ? new Date(value).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })
    : '—';
// "2026-11-19" → "19.11.2026". Ekranda tarihler hep bu biçimde gösterilir.
export function dateText(date: string) {
  const [year, month, day] = date.split('-');
  return year && month && day ? `${day}.${month}.${year}` : date;
}
// "2026-11-19" → "19.11" (grafik etiketleri gibi dar yerler için).
export const shortDate = (date: string) => dateText(date).slice(0, 5);
// İstanbul saatine göre şu anki saat ve dakika, "08:45" biçiminde.
export function nowTime() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}
