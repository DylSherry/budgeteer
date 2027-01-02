/** Where the money for everything is: which account, and what it's for. */
import { hasPot, inPot, summarise, periodAt, worth, type Account, type Category, type Data } from './budget';

export interface Pot { id: string; name: string; icon: string; amount: number; /** What it's made of, for the ones that open up. */ parts?: Pot[]; /** Opens this category. */ categoryId?: string }
export interface Place { account: Account | null; /** The account that everyday money and bills are paid from. */ main: boolean; total: number; pots: Pot[]; /** In the account, but not meant for anything. Below zero when the pots add up to more than it holds. */ free: number }

/** The account spending comes out of, if it has been added. */
export const mainAccount = (d: Data) => d.accounts.find((a) => a.type === 'spending') ?? null;
/** How much of a goal's pot is in each account. '' is money without a place. */
export function whereIs(d: Data, c: Category): Record<string, number> {
  const live = new Set(d.accounts.map((a) => a.id)), home = (id?: string) => (id && live.has(id) ? id : ''), out: Record<string, number> = {}, add = (id: string, n: number) => { out[id] = (out[id] ?? 0) + n; };
  const mine = new Set(d.txs.filter((t) => t.categoryId === c.id).map((t) => t.id)), start = c.fund?.start ?? 0;
  add(home(c.fund?.startIn ?? c.accountId), start);
  let known = start;
  for (const a of d.accounts) for (const e of a.entries) if ((e.txId && mine.has(e.txId)) || e.pot === c.id) { add(a.id, e.amount); known += e.amount; }
  add(home(c.accountId), inPot(d, c) - known);
  // Money spent from one place while it was kept in another comes off wherever there is some.
  for (const k of Object.keys(out)) if (out[k]! < 0) { let short = -out[k]!; out[k] = 0; for (const o of Object.keys(out)) { const n = Math.min(short, Math.max(0, out[o]!)); out[o]! -= n; short -= n; } }
  return Object.fromEntries(Object.entries(out).filter(([, n]) => n > 0));
}
export function places(d: Data, now: string): Place[] {
  const s = summarise(d, periodAt(d, now), now), main = mainAccount(d), pots = d.categories.filter((c) => hasPot(c) && !c.archived).map((c) => ({ c, in: whereIs(d, c) }));
  const potsIn = (id: string): Pot[] => pots.filter((p) => p.in[id]).map(({ c, in: w }) => ({ id: c.id, categoryId: c.id, name: c.name, icon: c.icon, amount: w[id]! }));
  const group = (id: string, name: string, icon: string, kinds: string[], amount?: number): Pot[] => { const parts = s.lines.filter((l) => kinds.includes(l.cat.kind) && l.left > 0).map((l) => ({ id: l.cat.id, categoryId: l.cat.id, name: l.cat.name, icon: l.cat.icon, amount: l.left })), n = amount ?? parts.reduce((x, p) => x + p.amount, 0); return n > 0 ? [{ id, name, icon, amount: n, parts }] : []; };
  // Everything that hasn't been spent or moved yet is still in the account that pay goes into.
  const day = [...group('everyday', 'Everyday', 'cart', ['everyday'], Math.max(0, s.left)), ...group('bills', 'Bills to pay', 'repeat', ['bill']), ...group('move', 'Still to move', 'piggy', ['save', 'goal', 'yearly']), ...(s.unassigned > 0 && s.plan.income ? [{ id: 'unplanned', name: 'Unplanned', icon: 'wallet', amount: s.unassigned }] : []), ...(main ? potsIn(main.id) : [])];
  const sum = (l: Pot[]) => l.reduce((n, p) => n + p.amount, 0), out: Place[] = [{ account: main, main: true, total: sum(day), pots: day, free: 0 }];
  for (const a of d.accounts) if (a !== main) { const list = potsIn(a.id), total = worth(a); out.push({ account: a, main: false, total, pots: list, free: total - sum(list) }); }
  const lost = potsIn('');
  if (lost.length) out.push({ account: null, main: false, total: sum(lost), pots: lost, free: 0 });
  return out;
}
/** Changes where a pot's new money goes. With moved, what was already in it goes along. */
export function setPlace(d: Data, id: string, accountId: string | null, moved: boolean, now: string, uid: () => string) {
  const c = d.categories.find((x) => x.id === id)!, before = whereIs(d, c);
  if (c.fund && c.fund.start && !c.fund.startIn && c.accountId) c.fund.startIn = c.accountId;
  if (accountId) c.accountId = accountId; else delete c.accountId;
  if (moved && accountId) for (const [from, n] of Object.entries(before)) if (from && from !== accountId) for (const [to, x] of [[from, -n], [accountId, n]] as const) d.accounts.find((a) => a.id === to)!.entries.push({ id: uid(), date: now, kind: 'in', amount: x, pot: id });
}
