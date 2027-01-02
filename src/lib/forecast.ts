/** Where a goal could get to if the plan carries on as it is. */
import { addDays, allocate, inPot, isWaiting, periodAt, planFor, summarise, type Data } from './budget';
import { landsOn, LIFETIME, paydaysLeft, share, taxYear, usedLife, usedYear } from './taxfree';

export interface Forecast { /** What's in it after this many paydays. */ at: Record<number, number>; /** Paydays until it's full, if it has a target. */ full: number | null }
/** rate is growth a year, such as 0.06. Pay and the plan stay the same. */
export function forecast(d: Data, id: string, now: string, rate = 0, marks = [12, 36, 60]): Forecast {
  const last = Math.max(...marks), pots = new Map(d.categories.filter((c) => c.fund).map((c) => [c.id, Math.max(0, inPot(d, c))]));
  const me = d.categories.find((c) => c.id === id)!, step = (1 + rate) ** (1 / 12), at: Record<number, number> = {};
  let full: number | null = me.fund?.target && pots.get(id)! >= me.fund.target ? 0 : null, p = periodAt(d, now), life = usedLife(d);
  const years = new Map<string, number>(), yearUsed = (date: string) => years.get(taxYear(date).name) ?? usedYear(d, date);
  // This month still has what hasn't been moved yet; before a first pay there's nothing to move.
  const s = summarise(d, p, now), first = isWaiting(d, now) ? null : Object.fromEntries(s.lines.map((l) => [l.cat.id, Math.max(0, l.left)]));
  if (!first) p = periodAt(d, addDays(p.end, 1));
  for (let n = 1; n <= last; n++, p = periodAt(d, addDays(p.end, 1))) {
    const day = landsOn(p), cap = (c: (typeof d.categories)[number]) => (c.fund ? (c.fund.target ? Math.max(0, c.fund.target - pots.get(c.id)!) : Infinity) : d.accounts.find((a) => a.id === c.accountId)?.type === 'taxfree' ? share(Math.max(0, Math.min(taxYear(day).limit - yearUsed(day), LIFETIME - life)), c.fast ? 1 : paydaysLeft(d, p)) : Infinity);
    const give = n === 1 && first ? first : allocate(d, planFor(d, p), cap);
    for (const c of d.categories) {
      const x = give[c.id] ?? 0;
      if (pots.has(c.id)) pots.set(c.id, pots.get(c.id)! * (c.id === id ? step : 1) + (c.fund!.target && c.id !== id ? Math.min(x, Math.max(0, c.fund!.target - pots.get(c.id)!)) : x));
      else if (x && d.accounts.find((a) => a.id === c.accountId)?.type === 'taxfree') { years.set(taxYear(day).name, yearUsed(day) + x); life += x; }
    }
    if (full === null && me.fund?.target && pots.get(id)! >= me.fund.target) full = n;
    if (marks.includes(n)) at[n] = Math.round(pots.get(id)!);
  }
  return { at, full };
}
