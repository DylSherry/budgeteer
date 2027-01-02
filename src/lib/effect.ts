/** Says in a few words what a change does to your money, by comparing the budget before and after it. */
import { money, periodAt, planFor, rands, summarise, worth, type Data, type Period, type Tx } from './budget';

const each = (d: Data, p: Period, now: string) => (d.first && periodAt(d, now).start === p.start && !!planFor(d, p).asOf ? '' : ' each month');
/** What a change to the plan does to the rest of it. */
export function planEffect(a: Data, b: Data, p: Period, now: string, /** The category being changed, which needs no mention. */ self?: string, once = false): string {
  const x = summarise(a, p, now), y = summarise(b, p, now), when = once ? ' this month' : each(b, p, now);
  const moved = y.lines.filter((l) => l.auto && l.cat.id !== self).map((l) => ({ name: l.cat.name, by: l.alloc - (x.lines.find((q) => q.cat.id === l.cat.id && q.auto)?.alloc ?? 0) })).filter((m) => m.by);
  const first = moved.sort((m, n) => Math.abs(n.by) - Math.abs(m.by))[0];
  if (y.unassigned < 0) return `${money(-y.unassigned)} more than you have`;
  if (first) return `${first.name} gets ${money(Math.abs(first.by))} ${first.by > 0 ? 'more' : 'less'}${when}`;
  if (y.unassigned !== x.unassigned) return y.unassigned ? `${money(y.unassigned)} left over` : 'Nothing left over';
  return '';
}
/** Money that went into or out of accounts. */
function accountEffect(a: Data, b: Data): string {
  const moves = b.accounts.map((n) => ({ name: n.name, by: worth(n) - worth(a.accounts.find((o) => o.id === n.id) ?? n) })).filter((m) => m.by);
  const up = moves.find((m) => m.by > 0), down = moves.find((m) => m.by < 0);
  if (up && down && up.by === -down.by) return `${money(up.by)} from ${down.name} to ${up.name}`;
  return up ? `${money(up.by)} added to ${up.name}` : down ? `${money(-down.by)} out of ${down.name}` : '';
}
const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
/** What was done, and what it changed. Null when nothing worth mentioning is different. */
export function describe(a: Data, b: Data, p: Period, now: string): { text: string; effect?: string } | null {
  const name = (d: Data, id: string | null) => d.categories.find((c) => c.id === id)?.name ?? 'No category', old = new Map(a.txs.map((t) => [t.id, t])), ids = new Set(b.txs.map((t) => t.id));
  const added = b.txs.filter((t) => !old.has(t.id)), gone = a.txs.filter((t) => !ids.has(t.id)), edited = b.txs.filter((t) => old.has(t.id) && !same(t, old.get(t.id)));
  const plan = planEffect(a, b, p, now), acct = accountEffect(a, b), out = (text: string, effect = '') => ({ text, ...(effect ? { effect } : {}) });
  const left = (t: Tx) => { const s = summarise(b, periodAt(b, t.date), now), c = b.categories.find((x) => x.id === t.categoryId), l = s.lines.find((x) => x.cat.id === (c?.parentId ?? c?.id)); return l && l.cat.kind === 'everyday' ? `${l.cat.name}: ${l.left < 0 ? `${money(-l.left)} over` : `${rands(l.left)} left`}` : ''; };
  const what = (t: Tx) => `${t.note || name(b, t.categoryId)} ${money(Math.abs(t.amount))}`;
  for (const c of a.categories) if (!c.archived && !b.categories.some((x) => x.id === c.id && !x.archived)) return out(`Removed ${c.name}`, plan);
  for (const c of b.categories) if (!a.categories.some((x) => x.id === c.id)) return out(`Added ${c.name}`, planEffect(a, b, p, now, c.id));
  const ticks = added.filter((t) => t.source === 'tick');
  if (ticks.length > 1) return out(`Ticked ${name(b, ticks[0]!.categoryId)} and ${ticks.length - 1} more`, acct);
  if (added.length + gone.length > 2 && added.length !== 1) return out(added.length ? `Added ${added.length} payments` : `Deleted ${gone.length} payments`);
  if (added[0]) { const t = added.find((x) => x.source === 'use') ?? added[0]; return out(t.source === 'tick' ? `Ticked ${name(b, t.categoryId)}, ${money(t.amount)}` : `Added ${what(t)}`, acct || left(t)); }
  if (gone[0]) return out(gone[0].source === 'tick' ? `Unticked ${name(a, gone[0].categoryId)}` : `Deleted ${gone[0].note || name(a, gone[0].categoryId)} ${money(Math.abs(gone[0].amount))}`, acct);
  if (edited[0]) return out(`Changed ${what(edited[0])}`, left(edited[0]));
  const q = planFor(a, p), r = planFor(b, p);
  if (q.income !== r.income) return out(`${r.asOf ? 'Money' : 'Pay'}: ${money(q.income)} to ${money(r.income)}`, plan);
  for (const c of b.categories) if ((q.alloc[c.id] ?? 0) !== (r.alloc[c.id] ?? 0)) return out(`${c.name}: ${money(q.alloc[c.id] ?? 0)} to ${money(r.alloc[c.id] ?? 0)}`, plan);
  if (!same(q.flow ?? [], r.flow ?? [])) return out('Changed where the rest goes', plan);
  if (!same(a.moves, b.moves)) return out('Moved money between categories');
  for (const c of b.accounts) { const o = a.accounts.find((x) => x.id === c.id); if (!o) return out(`Added ${c.name}`); if (!same(o.entries, c.entries)) return worth(o) === worth(c) ? out(`Checked ${c.name}`) : out(`${c.name}: ${money(worth(o))} to ${money(worth(c))}`); }
  for (const o of a.accounts) if (!b.accounts.some((x) => x.id === o.id)) return out(`Removed ${o.name}`);
  for (const c of b.categories) { const o = a.categories.find((x) => x.id === c.id)!; if (!same(o, c)) return out(`Edited ${c.name}`, plan); }
  return null;
}
