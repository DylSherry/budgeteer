import { describe, expect, it } from 'vitest';
import * as B from '../src/lib/budget';
import { matchFor } from '../src/lib/bring';
import { places, setPlace, whereIs } from '../src/lib/places';
const now = '2027-02-02', p = B.periodOf(now, 31);
function make(): B.Data {
  const d = B.emptyData('2026-12-28'); d.payday = 31;
  d.accounts = [{ id: 'bank', name: 'Bank', type: 'spending', entries: [{ id: 'x', date: now, kind: 'balance', amount: 900000 }] }, { id: 'sav', name: 'Savings', type: 'savings', entries: [{ id: 'y', date: '2027-01-01', kind: 'balance', amount: 50000 }] }, { id: 'ut', name: 'Unit trust', type: 'investment', entries: [{ id: 'z', date: '2027-01-01', kind: 'balance', amount: 1200000 }] }];
  d.categories = [{ id: 'food', name: 'Food', icon: 'cart', kind: 'everyday' }, { id: 'rent', name: 'Rent', icon: 'home', kind: 'bill' }, { id: 'safe', name: 'Emergency', icon: 'piggy', kind: 'goal', accountId: 'sav', fund: { target: 3000000, start: 1000000, startIn: 'ut' } }, { id: 'club', name: 'Club', icon: 'dot', kind: 'yearly', fund: { target: 400000, start: 0, yearly: true } }];
  d.plans[p.start] = { income: 1000000, alloc: { food: 300000, rent: 400000, safe: 200000, club: 30000 } };
  return d;
}
const put = (d: B.Data, id: string, amount: number, source: B.Tx['source'] = 'put') => B.putTx(d, { id: B.uid(), date: now, amount, categoryId: id, note: '', source });
describe('where the money is', () => {
  it('starts with everything in the account pay goes into', () => { const [bank] = places(make(), now); expect(bank).toMatchObject({ main: true, total: 1000000 }); expect(bank!.pots.map((x) => [x.id, x.amount])).toEqual([['everyday', 300000], ['bills', 400000], ['move', 230000], ['unplanned', 70000]]); });
  it('follows money as it is spent and moved', () => { const d = make(); put(d, 'food', 50000, 'quick'); B.toggleDone(d, 'rent', p, now); B.toggleDone(d, 'safe', p, now); const [bank, sav, ut] = places(d, now); expect(bank!.total).toBe(350000); expect(sav).toMatchObject({ total: 250000, free: 50000 }); expect(ut).toMatchObject({ total: 1200000, free: 200000 }); expect(whereIs(d, d.categories[2]!)).toEqual({ ut: 1000000, sav: 200000 }); });
  it('keeps a pot without a place in the bank', () => { const d = make(); put(d, 'club', 30000); const [bank] = places(d, now); expect(bank!.total).toBe(1000000); expect(bank!.pots.at(-1)).toMatchObject({ id: 'club', amount: 30000 }); d.categories[3]!.fund!.start = 5000; expect(places(d, now).at(-1)).toMatchObject({ account: null, total: 5000 }); d.categories[3]!.fund!.start = 0; setPlace(d, 'club', 'sav', false, now, B.uid); expect(whereIs(d, d.categories[3]!)).toEqual({ sav: 30000 }); });
  it('keeps a pot in the spending account without adding to its balance', () => { const d = make(); d.categories[3]!.accountId = 'bank'; put(d, 'club', 30000); expect(B.worth(d.accounts[0]!)).toBe(900000); const [bank] = places(d, now); expect(bank!.pots.find((x) => x.id === 'club')!.amount).toBe(30000); expect(bank!.total).toBe(1000000); });
  it('sends new money to a new place, and takes the rest along when asked', () => {
    const d = make(); put(d, 'safe', 200000); setPlace(d, 'safe', 'ut', false, now, B.uid); put(d, 'safe', 10000); expect(whereIs(d, d.categories[2]!)).toEqual({ ut: 1010000, sav: 200000 });
    setPlace(d, 'safe', 'sav', true, now, B.uid); expect(whereIs(d, d.categories[2]!)).toEqual({ sav: 1210000 }); expect(B.worth(d.accounts[2]!)).toBe(200000); expect(B.worth(d.accounts[1]!)).toBe(1260000);
  });
  it('takes spending off the pot even when it was kept elsewhere', () => { const d = make(); put(d, 'safe', 200000); B.payFrom(d, { id: 'u', date: now, amount: 500000, categoryId: 'safe', note: '', source: 'use' }); expect(Object.values(whereIs(d, d.categories[2]!)).reduce((a, b) => a + b, 0)).toBe(700000); });
});
it('a longer name updates the category it is about', () => { const d = make(); expect(matchFor(d, { name: 'Family: rent and food', kind: 'bill' })?.id).toBe('rent'); expect(matchFor(d, { name: 'Dog food', kind: 'everyday' })?.id).toBe('food'); expect(matchFor(d, { name: 'Petrol', kind: 'everyday' })).toBeUndefined(); });
