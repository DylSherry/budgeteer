import { describe, expect, it } from 'vitest';
import * as B from '../src/lib/budget';
import { sample } from '../src/lib/sample';

const make = () => {
  const d = B.emptyData('2026-12-01'); d.payday = 25;
  d.accounts = [{ id: 'a', name: 'S', type: 'savings', entries: [{ id: 'e', date: '2026-12-01', kind: 'balance', amount: 100000 }] }];
  d.categories = [{ id: 'rent', name: 'Rent', icon: 'home', kind: 'bill' }, { id: 'food', name: 'Food', icon: 'cart', kind: 'everyday' }, { id: 'save', name: 'Save', icon: 'piggy', kind: 'save', accountId: 'a' }];
  d.plans['2026-12-25'] = { income: 1000000, alloc: { rent: 500000, food: 310000, save: 100000 } };
  return d;
};
const now = '2026-12-28', p = B.periodOf(now, 25);

describe('periods', () => {
  it('runs payday to payday', () => expect(p).toEqual({ start: '2026-12-25', end: '2027-01-24', days: 31 }));
  it('handles the day before payday and payday itself', () => { expect(B.periodOf('2026-12-24', 25).start).toBe('2026-11-25'); expect(B.periodOf('2026-12-25', 25).start).toBe('2026-12-25'); });
  it('uses the last day of short months', () => {
    expect(B.periodOf('2027-02-28', 31)).toEqual({ start: '2027-02-28', end: '2027-03-30', days: 31 });
    expect(B.periodOf('2027-02-27', 31).start).toBe('2027-01-31');
  });
  it('covers every date once for every payday', () => {
    for (let pay = 1; pay <= 31; pay++) for (let i = 0, q = B.periodOf('2027-01-01', pay); i < 26; i++) { const n = B.periodOf(B.addDays(q.end, 1), pay); expect(n.start).toBe(B.addDays(q.end, 1)); expect(B.periodOf(n.end, pay)).toEqual(n); q = n; }
  });
});
describe('budget', () => {
  it('works out what is left', () => {
    const d = make(); B.putTx(d, { id: '1', date: now, amount: 30000, categoryId: 'food', note: '', source: 'quick' });
    const s = B.summarise(d, p, now);
    expect(s).toMatchObject({ left: 280000, daysLeft: 28, perDay: 10000, unassigned: 90000 });
  });
  it('takes bill overspend and uncategorised spending off what is left', () => {
    const d = make(); B.putTx(d, { id: '1', date: now, amount: 510000, categoryId: 'rent', note: '', source: 'quick' }); B.putTx(d, { id: '2', date: now, amount: 5000, categoryId: null, note: '', source: 'quick' });
    expect(B.summarise(d, p, now).left).toBe(295000);
  });
  it('keeps old months on their old plan', () => {
    const d = make(), next = B.periodOf('2027-01-25', 25);
    B.editPlan(d, next, (x) => { x.alloc.food = 1; });
    expect(B.planFor(d, p).alloc.food).toBe(310000); expect(B.planFor(d, next).alloc.food).toBe(1); expect(B.planFor(d, B.periodOf('2027-06-01', 25)).alloc.food).toBe(1);
  });
  it('keeps the plan when payday moves earlier', () => { const d = make(); d.payday = 20; expect(B.planFor(d, B.periodOf(now, 20)).income).toBe(1000000); });
  it('ticks and unticks a transfer, and moves the account with it', () => {
    const d = make(); expect(B.toggleDone(d, 'save', p, now)).toBe(true); expect(B.worth(d.accounts[0]!)).toBe(200000);
    expect(B.toggleDone(d, 'save', p, now)).toBe(true); expect(B.worth(d.accounts[0]!)).toBe(100000); expect(d.txs).toHaveLength(0);
  });
  it('sets a total over existing spending, up or down', () => {
    const d = make(); B.putTx(d, { id: '1', date: now, amount: 5000, categoryId: 'food', note: '', source: 'quick' });
    const spent = () => B.summarise(d, p, now).lines.find((l) => l.cat.id === 'food')!.spent;
    B.setTotal(d, 'food', p, 20000, now); expect(spent()).toBe(20000); B.setTotal(d, 'food', p, 3000, now); expect(spent()).toBe(3000); expect(d.txs).toHaveLength(2);
  });
  it('separates growth from money put in', () => {
    const d = make(), a = d.accounts[0]!; B.toggleDone(d, 'save', p, now); expect(B.growth(a)).toBeNull();
    a.entries.push({ id: 'z', date: '2026-12-30', kind: 'balance', amount: 205000 }); expect(B.growth(a)).toBe(5000);
  });
  it('moves money back out of savings without undoing the transfer', () => {
    const d = make(); B.toggleDone(d, 'save', p, now); const before = B.summarise(d, p, now).left;
    B.takeOut(d, 'save', 40000, now); const s = B.summarise(d, p, now);
    expect(s.left).toBe(before + 40000); expect(s.lines.find((l) => l.cat.id === 'save')!.left).toBe(0); expect(B.worth(d.accounts[0]!)).toBe(160000);
    B.toggleDone(d, 'save', p, now); expect(B.worth(d.accounts[0]!)).toBe(60000);
  });
  it('treats the wait for a first pay as one stretch, then the salary plan starts', () => {
    const d = make(); d.payday = 31; d.created = '2026-12-28'; d.plans = { '2026-11-30': { income: 2000000, alloc: { rent: 700000 } } };
    expect(B.comingPaydays(31, now)).toEqual(['2026-12-31', '2027-01-31', '2027-02-28']);
    B.setFirstPay(d, '2027-01-31', now);
    const wait = B.periodAt(d, now), work = B.periodAt(d, '2027-02-05');
    expect(wait).toEqual({ start: '2026-12-28', end: '2027-01-30', days: 34 }); expect(B.periodAt(d, '2027-01-10')).toEqual(wait);
    expect(B.periodAt(d, '2026-12-27')).toEqual({ start: '2026-11-30', end: '2026-12-27', days: 28 }); expect(work.start).toBe('2027-01-31');
    expect(B.planFor(d, wait)).toEqual({ income: 0, alloc: {} }); expect(B.planFor(d, work).income).toBe(2000000); expect(B.planFor(d, B.periodAt(d, '2027-06-01')).alloc.rent).toBe(700000);
    B.editPlan(d, wait, (p) => { p.income = 340000; p.alloc.food = 340000; });
    expect(B.summarise(d, wait, now)).toMatchObject({ left: 340000, daysLeft: 34, perDay: 10000 });
    for (const n of [25, 31, 5]) { B.setPayday(d, n, now); const w = B.periodAt(d, now); expect(B.planFor(d, w).income).toBe(340000); expect(B.planFor(d, B.periodAt(d, B.addDays(w.end, 1))).income).toBe(2000000); expect(B.periodAt(d, B.addDays(w.end, 1)).start).toBe(B.firstPay(d)); }
    B.setPayday(d, 31, now); B.setFirstPay(d, '2027-02-28', now); expect(B.planFor(d, B.periodAt(d, now)).income).toBe(340000); expect(B.periodAt(d, now).end).toBe('2027-02-27');
    B.setFirstPay(d, null, now); expect(B.planFor(d, B.periodAt(d, now)).income).toBe(2000000); expect(d.first).toBeUndefined();
  });
  it('fills a yearly pot, pays from it, and moves on a year', () => {
    const d = make(), c: B.Category = { id: 'club', name: 'Club', icon: 'hockey', kind: 'yearly', accountId: 'a', fund: { target: 180000, by: '2027-03-01', yearly: true, start: 30000 } };
    d.categories.push(c); expect(B.monthlyNeed(d, c, p)).toBe(50000); // paydays 25 Dec, 25 Jan, 25 Feb
    B.editPlan(d, p, (x) => { x.alloc.club = 50000; }); const before = B.summarise(d, p, now).left;
    B.toggleDone(d, 'club', p, now); expect(B.inPot(d, c)).toBe(80000); expect(B.worth(d.accounts[0]!)).toBe(150000); expect(B.monthlyNeed(d, c, p)).toBe(50000);
    expect(B.payFrom(d, { id: 'pay', date: now, amount: 180000, categoryId: 'club', note: '', source: 'use' })).toBe(100000);
    expect(B.inPot(d, c)).toBe(0); expect(c.fund!.by).toBe('2028-03-01'); expect(B.worth(d.accounts[0]!)).toBe(70000);
    expect(B.summarise(d, p, now).left).toBe(before - 100000); // only the part the pot couldn't cover
    expect(B.spentOf(d, d.txs)).toBe(180000);
    B.removeTx(d, 'pay'); expect(B.inPot(d, c)).toBe(80000); expect(B.summarise(d, p, now).left).toBe(before);
  });
  it('spending from a full pot leaves the month alone', () => {
    const d = make(); d.categories.push({ id: 'trip', name: 'Trip', icon: 'travel', kind: 'goal', fund: { target: 500000, start: 400000 } });
    const before = B.summarise(d, p, now).left; expect(B.payFrom(d, { id: 'x', date: now, amount: 150000, categoryId: 'trip', note: '', source: 'use' })).toBe(0);
    expect(B.summarise(d, p, now).left).toBe(before); expect(B.inPot(d, d.categories.at(-1)!)).toBe(250000); expect(B.monthlyNeed(d, d.categories.at(-1)!, p)).toBeNull();
  });
  it('leaves out what was spent before the balance was entered', () => {
    const d = make(); d.payday = 31; d.created = now; d.plans = { '2026-11-30': { income: 2000000, alloc: {} } }; B.setFirstPay(d, '2027-01-31', now);
    const add = (id: string, date: string, amount: number, x = {}) => B.putTx(d, { id, date, amount, categoryId: 'food', note: '', source: 'quick', ...x });
    const w = B.periodAt(d, now); B.editPlan(d, w, (x) => { x.income = 400000; x.alloc.food = 400000; });
    add('camp', '2026-12-20', 60000, { source: 'import', ref: 'r1' }); add('today', now, 5000, { source: 'import', ref: 'r2' });
    expect(B.summarise(d, w, now).left).toBe(400000); expect(B.isHistory(d, B.periodAt(d, '2026-12-20'))).toBe(true); expect(B.isHistory(d, w)).toBe(false);
    add('later', now, 10000); add('jan', '2027-01-03', 20000, { source: 'import', ref: 'r3' }); expect(B.summarise(d, w, now).left).toBe(370000);
    B.setBalance(d, w, 390000, '2027-01-04'); const s = B.summarise(d, w, '2027-01-04'); expect(s.left).toBe(370000); expect(s.unassigned).toBe(20000); expect(s.lines.find((l) => l.cat.id === 'food')!.spent).toBe(0);
    add('old', '2027-01-02', 9900, { source: 'import', ref: 'r4' }); expect(B.summarise(d, w, '2027-01-04').left).toBe(370000); add('new', '2027-01-04', 1000); expect(B.summarise(d, w, '2027-01-04').left).toBe(369000);
  });
  it('has no budget to go over before the first plan', () => { const d = make(), old = B.periodOf('2026-12-10', 25); expect(B.isHistory(d, old)).toBe(true); expect(B.isHistory(d, p)).toBe(false); expect(B.planFor(d, old).income).toBe(0); });
  it('formats money', () => { expect(B.money(123456789).replace(/\u00a0/g, ' ')).toBe('R 1 234 567.89'); expect(B.money(-5000).replace(/\u00a0/g, ' ')).toBe('−R 50'); });
  it('makes sample data that balances on any day', () => { for (let i = 0; i < 40; i++) { const t = B.addDays('2026-12-28', i), d = sample(t); expect(B.isData(d)).toBe(true); expect(B.summarise(d, B.periodOf(t, d.payday), t).unassigned).toBeGreaterThanOrEqual(0); } });
});

describe('leftovers', () => {
  const later = '2027-01-26', q = B.periodOf(later, 25);
  const spent = () => { const d = make(); B.putTx(d, { id: '1', date: now, amount: 110050, categoryId: 'food', note: '', source: 'quick' }); return d; };
  it('offers what was left, once', () => { const d = spent(); expect(B.leftover(d, now)).toBe(0); expect(B.leftover(d, later)).toBe(199900); B.settle(d, later, 199900, 'leave'); expect(B.leftover(d, later)).toBe(0); expect(B.summarise(d, q, later).left).toBe(310000); });
  it('adds it to this month only, and can be changed', () => {
    const d = spent(); B.settle(d, later, 199900, 'month'); expect(B.summarise(d, q, later)).toMatchObject({ left: 509900, carried: 199900 });
    B.settle(d, later, 199900, 'leave'); expect(B.summarise(d, q, later).left).toBe(310000);
  });
  it('saves it without touching this month', () => {
    const d = spent(); B.toggleDone(d, 'save', p, now); B.settle(d, later, 199900, { save: 'save' });
    expect(B.worth(d.accounts[0]!)).toBe(100000 + 100000 + 199900); expect(B.summarise(d, q, later)).toMatchObject({ left: 310000, carried: 0 }); expect(B.summarise(d, p, later).left).toBe(50);
  });
  it('stays quiet without an earlier budget, or after a new balance', () => { const d = make(); expect(B.leftover(d, now)).toBe(0); B.editPlan(d, q, (x) => { x.asOf = later; }); expect(B.leftover(d, later)).toBe(0); });
});
describe('suggested amounts', () => {
  it('fills only empty rows and never plans more than there is', () => {
    const d = make(); d.plans['2026-12-25'] = { income: 1000000, alloc: { rent: 900000 } }; const a = B.suggestPlan(d, p, now);
    expect(a.rent).toBeUndefined(); expect(a.food).toBeGreaterThan(0); expect(Object.values(a).reduce((x, y) => x + y, 0)).toBeLessThanOrEqual(100000);
  });
  it('uses earlier spending when there is some', () => {
    const d = make(); d.plans['2026-12-25'] = { income: 1000000, alloc: {} }; B.putTx(d, { id: '1', date: '2026-12-10', amount: 212300, categoryId: 'food', note: '', source: 'import', ref: 'x' });
    expect(B.suggestPlan(d, p, now)).toEqual({ rent: 300000, food: 215000, save: 100000 });
  });
  it('gives nothing without money', () => { const d = make(); d.plans['2026-12-25'] = { income: 0, alloc: {} }; expect(B.suggestPlan(d, p, now)).toEqual({}); });
});

describe('bill days', () => {
  const on = (day: number, at = now, q = p) => B.dueOn({ id: 'x', name: '', icon: '', kind: 'bill', day }, q, at);
  it('finds the date inside the period', () => { expect(on(1)).toBe('2027-01-01'); expect(on(26)).toBe('2026-12-26'); expect(on(24)).toBe('2027-01-24'); expect(B.dueOn({ id: 'x', name: '', icon: '', kind: 'bill' }, p, now)).toBeNull(); });
  it('uses the last day of short months', () => expect(on(31, '2027-02-26', B.periodOf('2027-02-26', 25))).toBe('2027-02-28'));
  it('always finds one date for every day and payday', () => { for (let pay = 1; pay <= 31; pay++) for (let day = 1; day <= 31; day++) for (const at of ['2027-01-15', '2027-02-27', '2027-03-01', '2028-02-29']) { const q = B.periodOf(at, pay), d = on(day, at, q); if (d) expect(d >= q.start && d <= q.end).toBe(true); else expect(q.days).toBeLessThan(31); } });
});

describe('finding and comparing', () => {
  const tx = (id: string, date: string, amount: number, categoryId: string | null, note = '', source: B.Tx['source'] = 'quick'): B.Tx => ({ id, date, amount, categoryId, note, source });
  const full = () => { const d = make(); for (const t of [tx('a', '2026-11-25', 20000, 'food', 'Checkers Rosebank'), tx('b', '2026-12-20', 90000, 'food'), tx('c', '2026-12-27', 25050, 'food', 'Checkers'), tx('d', '2026-12-28', 125000, 'rent'), tx('e', '2026-12-28', 5000, 'save', '', 'tick')]) B.putTx(d, t); return d; };
  const ids = (q: string) => B.search(full(), q).map((t) => t.id).join('');
  it('searches notes, categories and amounts', () => { expect(ids('checkers')).toBe('ca'); expect(ids('checkers rose')).toBe('a'); expect(ids('250')).toBe('c'); expect(ids('250,5')).toBe('c'); expect(ids('25')).toBe(''); expect(ids('R 1 250')).toBe('d'); expect(ids('food 200')).toBe('a'); expect(ids('  ')).toBe(''); expect(ids('(')).toBe(''); });
  it('compares the same number of days, without savings or bills', () => {
    const c = B.compare(full(), p, now)!; expect(c).toMatchObject({ now: 25050, before: 20000 }); expect(c.rows).toHaveLength(1);
    expect(B.compare(full(), p, '2027-02-01')).toMatchObject({ now: 25050, before: 110000 });
  });
  it('needs a full month to compare with', () => { const d = full(); d.txs = d.txs.filter((t) => t.id !== 'a'); expect(B.compare(d, p, now)).toBeNull(); });
  it('tells savings apart from spending', () => { const d = full(); expect(d.txs.filter((t) => B.isMove(d, t)).map((t) => t.id)).toEqual(['e']); });
});

describe('small wins', () => {
  const goal = () => { const d = make(); d.categories.push({ id: 'g', name: 'Bike', icon: 'dot', kind: 'goal', fund: { target: 50000, start: 40000 } }, { id: 'wifi', name: 'Wifi', icon: 'wifi', kind: 'bill' }); d.plans['2026-12-25']!.alloc.wifi = 50000; return d; };
  const after = (d: B.Data, f: (d: B.Data) => void) => { const n = structuredClone(d); f(n); return n; };
  it('notices a goal that fills up, once', () => { const d = goal(), put = (a: number) => (x: B.Data) => B.putTx(x, { id: `p${a}`, date: now, amount: a, categoryId: 'g', note: '', source: 'put' }); expect(B.win(d, after(d, put(9900)), now)).toBeNull(); const full = after(d, put(10000)); expect(B.win(d, full, now)).toBe('Bike is fully saved'); expect(B.win(full, after(full, put(100)), now)).toBeNull(); });
  it('notices the last bill, but not a change of plan', () => { const d = goal(), one = after(d, (x) => { B.toggleDone(x, 'rent', p, now); }); expect(B.win(d, one, now)).toBeNull(); expect(B.win(one, after(one, (x) => { B.toggleDone(x, 'wifi', p, now); }), now)).toBe('All bills paid'); expect(B.win(one, after(one, (x) => { x.plans['2026-12-25']!.alloc.wifi = 0; }), now)).toBeNull(); });
  it('finds accounts not checked since payday', () => { const d = make(); expect(B.staleAccounts(d, now)).toHaveLength(1); B.toggleDone(d, 'save', p, now); expect(B.staleAccounts(d, now)).toHaveLength(1); d.accounts[0]!.entries.push({ id: 'n', date: now, kind: 'balance', amount: 1 }); expect(B.staleAccounts(d, now)).toHaveLength(0); d.accounts[0]!.entries = []; expect(B.staleAccounts(d, now)).toHaveLength(0); });
});
