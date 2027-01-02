/** Tax-free savings limits. They count per person, so all tax-free accounts are added together. */
import { addDays, periodAt, type Data, type Period } from './budget';

/** What you may put in per tax year, by the day it starts. Later years use the newest until SARS changes it. */
const YEARLY: [string, number][] = [['2026-03-01', 4_600_000], ['2020-03-01', 3_600_000], ['0000', 3_300_000]];
export const LIFETIME = 50_000_000;
/** The tax year a date is in: 1 March to the end of February. Named after the year it ends. */
export function taxYear(date: string) {
  const y = Number(date.slice(0, 4)) + (date.slice(5) >= '03-01' ? 1 : 0), start = `${y - 1}-03-01`;
  return { name: String(y), start, end: addDays(`${y}-03-01`, -1), limit: YEARLY.find(([from]) => start >= from)![1] };
}
const counted = (d: Data, from: string, to: string) => d.accounts.filter((a) => a.type === 'taxfree').reduce((n, a) => n + a.entries.reduce((m, e) => (e.kind === 'in' && e.amount > 0 && e.date >= from && e.date <= to ? m + e.amount : m), 0), 0);
/** Money put in during a tax year, up to a date. Taking money out doesn't give any of the limit back. */
export const usedYear = (d: Data, date: string, upTo = '9999') => { const y = taxYear(date); return Math.max(0, counted(d, y.start, upTo < y.end ? upTo : y.end) + (d.taxfree?.years[y.name] ?? 0)); };
export const usedLife = (d: Data, upTo = '9999') => Math.max(0, counted(d, '0000', upTo) + (d.taxfree?.life ?? 0));
/** What can still go in without the 40% penalty. */
export const roomLeft = (d: Data, date: string, upTo?: string) => Math.max(0, Math.min(taxYear(date).limit - usedYear(d, date, upTo), LIFETIME - usedLife(d, upTo)));
/** Records the totals someone knows. Anything the app counts later is added on top. */
export function setUsed(d: Data, date: string, year: number, life: number) {
  const y = taxYear(date);
  d.taxfree = { years: { ...d.taxfree?.years, [y.name]: year - counted(d, y.start, y.end) }, life: Math.max(year, life) - counted(d, '0000', '9999') };
}
/** Money paid on payday usually lands the next day, which matters when payday is the last day of February. */
export const landsOn = (p: Period) => addDays(p.start, 1);
/** Paydays left in the tax year, this one included. */
export function paydaysLeft(d: Data, p: Period): number {
  const { end } = taxYear(landsOn(p)); let n = 1;
  for (let q = periodAt(d, addDays(p.end, 1)); landsOn(q) <= end && n < 24; q = periodAt(d, addDays(q.end, 1))) n++;
  return n;
}
/** An even part in whole rands. The last payday takes what rounding left behind. */
export const share = (room: number, n: number) => (n === 1 ? room : Math.floor(room / n / 100) * 100);
/** What to put in each payday, from a period on, to use up this tax year's limit. */
export function fillMonthly(d: Data, p: Period): number {
  return share(roomLeft(d, landsOn(p), addDays(p.start, -1)), paydaysLeft(d, p));
}
