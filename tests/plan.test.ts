import { describe, expect, it } from 'vitest';
import * as B from '../src/lib/budget';
import { forecast } from '../src/lib/forecast';
import * as T from '../src/lib/taxfree';

const now = '2027-02-02', p = B.periodOf(now, 31), q = B.periodOf('2027-03-05', 31);
const cat = (id: string, kind: B.Kind, more: Partial<B.Category> = {}): B.Category => ({ id, name: id, icon: 'dot', kind, ...more });
/** Made-up pay on the last day of the month. */
function make(): B.Data {
  const d = B.emptyData('2026-12-28'); d.payday = 31;
  d.accounts = [{ id: 'tf', name: 'Tax-free', type: 'taxfree', entries: [] }];
  d.categories = [cat('bills', 'bill'), cat('fun', 'everyday'), cat('eat', 'everyday'), cat('gifts', 'everyday'), cat('free', 'save', { accountId: 'tf' }), cat('safe', 'goal', { fund: { target: 3000000, start: 736000 } }), cat('land', 'goal', { fund: { target: 0, start: 0 } })];
  d.plans[p.start] = { income: 1764436, alloc: { bills: 500000, fun: 250000, gifts: 30000, free: 383333 }, flow: ['safe', 'land'] };
  return d;
}
const line = (d: B.Data, id: string, at = p, t = now) => B.lineOf(B.summarise(d, at, t), id)!;
const spend = (d: B.Data, id: string | null, amount: number, date = now, source: B.Tx['source'] = 'quick') => B.putTx(d, { id: B.uid(), date, amount, categoryId: id, note: '', source });

describe('whatever is left', () => {
  it('goes to the first goal', () => { const d = make(), s = B.summarise(d, p, now); expect(line(d, 'safe')).toMatchObject({ alloc: 601103, auto: true }); expect(line(d, 'land').alloc).toBe(0); expect(s.unassigned).toBe(0); });
  it('spills over when the first is nearly full', () => { const d = make(); d.categories[5]!.fund!.start = 2800000; expect(line(d, 'safe').alloc).toBe(200000); expect(line(d, 'land').alloc).toBe(401103); });
  it('follows every change to the plan, and never goes below zero', () => { const d = make(); B.editPlan(d, p, (x) => { x.alloc.fun = 350000; }); expect(line(d, 'safe').alloc).toBe(501103); B.editPlan(d, p, (x) => { x.alloc.bills = 3000000; }); expect(line(d, 'safe').alloc).toBe(0); expect(B.summarise(d, p, now).unassigned).toBeLessThan(0); });
  it('stays the same during the month as the goal fills', () => { const d = make(); B.toggleDone(d, 'safe', p, now); expect(line(d, 'safe')).toMatchObject({ alloc: 601103, left: 0 }); });
  it('stops a tax-free account at the limit', () => { const d = make(); d.plans[p.start]!.flow = ['free', 'land']; T.setUsed(d, now, 4400000, 12000000); expect(line(d, 'free').alloc).toBe(200000); expect(line(d, 'land').alloc).toBe(1764436 - 780000 - 200000); });
  it('spreads the tax-free limit over the year, or fills it first', () => {
    const d = make(), r = B.periodOf('2027-04-10', 31); d.plans[p.start]!.flow = ['free', 'safe', 'land']; T.setUsed(d, now, 3700000, 10000000);
    expect(line(d, 'free').alloc).toBe(900000); expect(line(d, 'free', B.periodOf('2027-02-28', 31), '2027-02-28').alloc).toBe(383300);
    d.categories.find((c) => c.id === 'free')!.fast = true; expect(line(d, 'free', r, '2027-04-10').alloc).toBe(984436);
    delete d.categories.find((c) => c.id === 'free')!.fast; expect(Math.abs(forecast(d, 'land', now).at[12]! - (84436 + 11 * (984436 - 383300) - 2264000))).toBeLessThan(1000);
  });
  it('leaves plans without it as they were', () => { const d = make(); delete d.plans[p.start]!.flow; expect(B.summarise(d, p, now).unassigned).toBe(601103); });
});
describe('categories inside another', () => {
  it('share one amount', () => { const d = make(); B.putInside(d, 'eat', 'fun'); spend(d, 'eat', 60000); spend(d, 'fun', 10000); const l = line(d, 'fun'); expect(l).toMatchObject({ alloc: 250000, spent: 70000, left: 180000 }); expect(l.parts).toHaveLength(1); expect(line(d, 'eat').spent).toBe(60000); expect(B.summarise(d, p, now).lines.some((x) => x.cat.id === 'eat')).toBe(false); });
  it('keep every month adding up when one moves in', () => { const d = make(); d.plans[p.start]!.alloc.eat = 100000; d.plans[q.start] = { income: 1764436, alloc: { fun: 200000, eat: 50000 } }; spend(d, 'eat', 30000); const a = B.summarise(d, p, now); B.putInside(d, 'eat', 'fun'); const b = B.summarise(d, p, now); expect([b.left, b.planned, b.unassigned]).toEqual([a.left, a.planned, a.unassigned]); expect(line(d, 'fun', q).alloc).toBe(250000); });
  it('come out again when the group goes', () => { const d = make(); B.putInside(d, 'eat', 'fun'); spend(d, 'eat', 100); B.removeCategory(d, 'fun', p); expect(line(d, 'eat').spent).toBe(100); });
  it('count once in a typed total, search and comparison', () => { const d = make(); B.putInside(d, 'eat', 'fun'); spend(d, 'eat', 40000); B.setTotal(d, 'fun', p, 90000, now); expect(line(d, 'fun').spent).toBe(90000); expect(B.search(d, 'fun').length).toBe(2); });
});
describe('keeping what is left', () => {
  const kept = () => { const d = make(); d.categories.find((c) => c.id === 'gifts')!.keep = p.start; return d; }, later = '2027-03-05';
  it('adds it to the next month', () => { const d = kept(); spend(d, 'gifts', 10000); spend(d, 'fun', 250000); expect(line(d, 'gifts', q, later)).toMatchObject({ alloc: 30000, kept: 20000, left: 50000 }); expect(B.leftover(d, later)).toBe(0); });
  it('builds up over months', () => { const d = kept(), r = B.periodOf('2027-04-10', 31); expect(line(d, 'gifts', r, '2027-04-10').kept).toBe(60000); });
  it('does not promise money that was spent elsewhere', () => { const d = kept(); spend(d, 'fun', 265000); expect(line(d, 'gifts', q, later).kept).toBe(15000); });
  it('leaves the rest to be dealt with', () => { const d = kept(); spend(d, 'fun', 200000); expect(B.leftover(d, later)).toBe(50000); });
  it('starts only when it is switched on', () => { const d = kept(); d.categories.find((c) => c.id === 'gifts')!.keep = q.start; expect(line(d, 'gifts', q, later).kept).toBe(0); });
});
describe('covering and payday', () => {
  it('moves money for one month only', () => { const d = make(); spend(d, 'fun', 260000); B.moveTo(d, p, 'fun', 'gifts', 10000); expect(line(d, 'fun').left).toBe(0); expect(line(d, 'gifts').alloc).toBe(20000); expect(line(d, 'fun', q).alloc).toBe(250000); });
  it('takes it from whatever is left without counting twice', () => { const d = make(); B.moveTo(d, p, 'fun', 'safe', 10000); expect(line(d, 'safe').alloc).toBe(591103); expect(B.summarise(d, p, now).unassigned).toBe(0); });
  it('uses what really came in, once or from now on', () => { const d = make(); B.confirmPay(d, p, 2000000, false); expect(line(d, 'safe').alloc).toBe(836667); expect(B.summarise(d, q, now).plan.income).toBe(1764436); B.confirmPay(d, p, 2000000, true); expect(B.summarise(d, q, now).plan.income).toBe(2000000); expect(d.got).toEqual({}); });
});
describe('tax-free limits', () => {
  it('knows the tax year', () => { expect(T.taxYear('2027-02-28')).toMatchObject({ name: '2027', end: '2027-02-28', limit: 4600000 }); expect(T.taxYear('2027-03-01')).toMatchObject({ name: '2028', end: '2028-02-29' }); expect(T.taxYear('2026-02-10').limit).toBe(3600000); });
  it('adds what goes in to what was typed', () => { const d = make(); T.setUsed(d, now, 1000000, 9000000); spend(d, 'free', 383300); expect(T.usedYear(d, now)).toBe(1383300); expect(T.usedLife(d)).toBe(9383300); expect(T.roomLeft(d, now)).toBe(3216700); expect(T.roomLeft(d, '2027-03-02')).toBe(4600000); });
  it('does not give room back for money taken out', () => { const d = make(); spend(d, 'free', 500000); d.accounts[0]!.entries.push({ id: 'o', date: now, kind: 'in', amount: -300000 }); expect(T.usedYear(d, now)).toBe(500000); });
  it('works out the monthly amount', () => { const d = make(); expect(T.fillMonthly(d, B.periodOf('2027-02-28', 31))).toBe(383300); T.setUsed(d, now, 4000000, 4000000); expect(T.fillMonthly(d, p)).toBe(600000); });
  it('stops at the lifetime limit', () => { const d = make(); T.setUsed(d, now, 0, 49900000); expect(T.roomLeft(d, now)).toBe(100000); });
});
describe('forecast', () => {
  it('fills the first goal, then the next', () => { const d = make(); expect(forecast(d, 'safe', now).full).toBe(4); const f = forecast(d, 'land', now); expect(f.full).toBeNull(); expect(f.at[12]).toBe(601103 * 12 - 2264000); expect(f.at[60]).toBe(601103 * 60 - 2264000); });
  it('grows', () => { const d = make(); expect(forecast(d, 'land', now, 0.06).at[60]).toBeGreaterThan(forecast(d, 'land', now).at[60]!); });
  it('waits for a first pay', () => { const d = make(); d.first = { from: '2026-12-28', month: '2027-01' }; d.plans['2026-12-28'] = { income: 400000, alloc: { fun: 400000 } }; expect(forecast(d, 'safe', '2027-01-05').full).toBe(4); });
});
