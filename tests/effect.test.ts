import { describe, expect, it } from 'vitest';
import * as B from '../src/lib/budget';
import { describe as tell, planEffect } from '../src/lib/effect';
import { astray, bankSteps, everything, places } from '../src/lib/places';
const now = '2027-02-10', p = B.periodOf(now, 31), copy = (d: B.Data) => structuredClone(d);
function make(): B.Data {
  const d = B.emptyData('2026-12-28'); d.payday = 31;
  d.accounts = [{ id: 'sav', name: 'Notice', type: 'savings', entries: [{ id: 'y', date: '2027-01-01', kind: 'balance', amount: 50000 }] }];
  d.categories = [{ id: 'food', name: 'Food', icon: 'cart', kind: 'everyday' }, { id: 'fun', name: 'Fun', icon: 'fun', kind: 'everyday', keep: '2027-01-31' }, { id: 'rent', name: 'Rent', icon: 'home', kind: 'bill' }, { id: 'safe', name: 'Emergency', icon: 'piggy', kind: 'goal', accountId: 'sav', fund: { target: 0, start: 0 } }, { id: 'dream', name: 'Dream', icon: 'dot', kind: 'goal', fund: { target: 0, start: 0 } }, { id: 'inv', name: 'Loose', icon: 'dot', kind: 'save' }];
  d.plans['2027-01-31'] = { income: 1000000, alloc: { food: 300000, fun: 50000, rent: 400000, safe: 100000, inv: 10000 }, flow: ['dream'] };
  return d;
}
const plan = (d: B.Data, f: (x: B.Plan) => void) => { const c = copy(d); B.editPlan(c, p, f); return c; };
describe('what a change does', () => {
  it('names who gets more or less', () => { const d = make(); expect(planEffect(d, plan(d, (x) => { x.alloc.food = 320000; }), p, now, 'food')).toBe('Dream gets R\u00a0200 less each month'); expect(planEffect(d, plan(d, (x) => { x.income = 963000; }), p, now)).toBe('Dream gets R\u00a0370 less each month'); expect(planEffect(d, plan(d, (x) => { x.alloc.food = 900000; }), p, now)).toBe('R\u00a04\u00a0600 more than you have'); });
  it('says what is left over when nothing takes it', () => { const d = plan(make(), (x) => { delete x.flow; }); expect(planEffect(d, plan(d, (x) => { x.alloc.food = 400000; }), p, now)).toBe('R\u00a0400 left over'); });
  it('describes the common changes', () => {
    const d = make(), run = (f: (c: B.Data) => void) => { const c = copy(d); f(c); return tell(d, c, p, now); };
    expect(run((c) => B.putTx(c, { id: 'a', date: now, amount: 25000, categoryId: 'food', note: '', source: 'quick' }))).toEqual({ text: 'Added Food R\u00a0250', effect: 'Food: R\u00a02\u00a0750 left' });
    expect(run((c) => B.toggleDone(c, 'safe', p, now))).toEqual({ text: 'Ticked Emergency, R\u00a01\u00a0000', effect: 'R\u00a01\u00a0000 added to Notice' });
    expect(run((c) => B.removeCategory(c, 'fun', p))).toEqual({ text: 'Removed Fun', effect: 'Dream gets R\u00a0500 more each month' });
    expect(run((c) => { B.editPlan(c, p, (x) => { x.alloc.food = 290000; }); })).toEqual({ text: 'Food: R\u00a03\u00a0000 to R\u00a02\u00a0900', effect: 'Dream gets R\u00a0100 more each month' });
    expect(run(() => {})).toBeNull();
  });
});
describe('one total', () => {
  it('has every rand in one place', () => { const d = make(); expect(everything(places(d, now))).toBe(1050000); B.toggleDone(d, 'safe', p, now); B.toggleDone(d, 'dream', p, now); B.toggleDone(d, 'inv', p, now); expect(everything(places(d, now))).toBe(1050000); B.putTx(d, { id: 'a', date: now, amount: 25000, categoryId: 'food', note: '', source: 'quick' }); expect(everything(places(d, now))).toBe(1025000); expect(bankSteps(d, p, B.summarise(d, p, now)).map((x) => [x.text, x.amount])).toEqual([['Pay', 1000000], ['Everyday spending', -25000], ['Moved to savings', -250000], ['Savings kept here', 150000]]); });
  it('always adds up, whatever happens', () => {
    let seed = 7; const r = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    for (let run = 0; run < 60; run++) {
      const d = make(); d.carried = r(2) ? { [p.start]: r(50000) } : undefined;
      if (!r(3)) d.accounts.push({ id: 'bank', name: 'Bank', type: 'spending', entries: [] }), d.categories[4]!.accountId = 'bank';
      for (let i = 0; i < 14; i++) {
        const c = d.categories[r(d.categories.length)]!, amount = 100 + r(200000);
        if (c.archived) continue;
        const k = r(7);
        if (k < 3) B.putTx(d, { id: B.uid(), date: B.addDays(p.start, r(10)), amount, categoryId: r(9) ? c.id : null, note: '', source: 'quick' });
        else if (k === 3) B.toggleDone(d, c.id, p, now);
        else if (k === 4) B.editPlan(d, p, (x) => { x.alloc[c.id] = amount; });
        else if (k === 5 && B.hasPot(c)) B.payFrom(d, { id: B.uid(), date: now, amount, categoryId: c.id, note: '', source: 'use' });
        else if (k === 6 && !r(4)) B.removeCategory(d, c.id, p);
        expect(astray(d, now), `run ${run}, step ${i}`).toBe(0);
      }
    }
  });
});
