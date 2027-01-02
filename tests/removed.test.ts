import { describe, expect, it } from 'vitest';
import * as B from '../src/lib/budget';
const now = '2027-01-10', later = '2027-02-10';
function make(): B.Data {
  const d = B.emptyData('2026-12-28'); d.payday = 31;
  d.categories = [{ id: 'rent', name: 'Rent', icon: 'home', kind: 'bill' }, { id: 'old', name: 'Old', icon: 'dot', kind: 'bill' }, { id: 'dream', name: 'Dream', icon: 'dot', kind: 'goal', fund: { target: 0, start: 0 } }];
  const plan = () => ({ income: 1000000, alloc: { rent: 400000, old: 70000 }, flow: ['dream'] });
  d.plans[B.periodAt(d, now).start] = plan(); d.plans[B.periodAt(d, later).start] = plan();
  B.putTx(d, { id: 't', date: now, amount: 5000, categoryId: 'old', note: '', source: 'quick' });
  return d;
}
const sum = (d: B.Data, on: string) => B.summarise(d, B.periodAt(d, on), on), dream = (d: B.Data, on: string) => sum(d, on).lines.find((l) => l.cat.id === 'dream')!.alloc;
describe('a removed category', () => {
  it('holds nothing back in a plan that still has its amount', () => { const d = make(); d.categories[1]!.archived = true; expect(sum(d, later).unassigned).toBe(0); expect(dream(d, later)).toBe(600000); });
  it('keeps its amount in a month it was used in', () => { const d = make(); d.categories[1]!.archived = true; expect(sum(d, now).lines.find((l) => l.cat.id === 'old')!.alloc).toBe(70000); expect(sum(d, now).unassigned).toBe(0); });
  it('leaves later plans as well', () => { const d = make(); B.removeCategory(d, 'old', B.periodAt(d, now)); expect(d.plans[B.periodAt(d, later).start]!.alloc.old).toBeUndefined(); expect(sum(d, now).unassigned).toBe(0); });
});
