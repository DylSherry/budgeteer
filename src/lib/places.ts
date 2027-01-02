/** Where the money for everything is: which account, and what it's for. */
import { counts, hasPot, inPeriod, inPot, periodAt, summarise, worth, type Account, type Category, type Data, type Period, type Summary } from './budget';

export interface Pot { id: string; name: string; icon: string; amount: number; /** What it's made of, for the ones that open up. */ parts?: Pot[]; /** Opens this category. */ categoryId?: string }
export interface Place { account: Account | null; /** The account that everyday money and bills are paid from. */ main: boolean; total: number; pots: Pot[]; /** In the account, but not meant for anything. Below zero when the pots add up to more than it holds. */ free: number }

/** The account spending comes out of, if it has been added. */
export const mainAccount = (d: Data) => d.accounts.find((a) => a.type === 'spending') ?? null;
const linked = (d: Data, c: Category) => !!c.accountId && d.accounts.some((a) => a.id === c.accountId);
/** Money that's kept for something. Savings with an account of their own are that account. */
const isPot = (d: Data, c: Category) => (hasPot(c) || (c.kind === 'save' && !linked(d, c)));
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
/** Without a place, what was there from the start could be anywhere. What was put in since never left the bank. */
function unplaced(d: Data, c: Category) { const n = whereIs(d, c)[''] ?? 0, start = c.fund && !(c.fund.startIn && d.accounts.some((a) => a.id === c.fund!.startIn)) && !linked(d, c) ? Math.min(n, c.fund.start) : 0; return { start, put: n - start }; }

export function places(d: Data, now: string): Place[] {
  const s = summarise(d, periodAt(d, now), now), main = mainAccount(d), pots = d.categories.filter((c) => isPot(d, c)).map((c) => ({ c, in: whereIs(d, c), no: unplaced(d, c) }));
  const pot = (c: Category, amount: number): Pot => ({ id: c.id, categoryId: c.id, name: c.name, icon: c.icon, amount });
  // One that's still empty shows up too, so you can see where its money will go.
  const potsIn = (id: string): Pot[] => pots.filter((p) => p.in[id] || (p.c.accountId === id && !p.c.archived && !inPot(d, p.c))).map(({ c, in: w }) => pot(c, w[id] ?? 0));
  const group = (id: string, name: string, icon: string, kinds: string[], amount?: number): Pot[] => { const parts = s.lines.filter((l) => kinds.includes(l.cat.kind) && l.left > 0).map((l) => pot(l.cat, l.left)), n = amount ?? parts.reduce((x, p) => x + p.amount, 0); return n ? [{ id, name, icon, amount: n, parts }] : []; };
  // Everything that hasn't been spent or moved yet is still in the account that pay goes into.
  const day = [...group('everyday', 'Everyday', 'cart', ['everyday'], s.left), ...group('bills', 'Bills to pay', 'repeat', ['bill']), ...group('move', 'To move', 'piggy', ['save', 'goal', 'yearly']), ...(s.unassigned && s.plan.income ? [{ id: 'unplanned', name: s.unassigned > 0 ? 'Left over' : 'Planned too much', icon: 'wallet', amount: s.unassigned }] : []), ...(main ? potsIn(main.id) : []), ...pots.filter((p) => p.no.put > 0).map((p) => pot(p.c, p.no.put))];
  const sum = (l: Pot[]) => l.reduce((n, p) => n + p.amount, 0), out: Place[] = [{ account: main, main: true, total: sum(day), pots: day, free: 0 }];
  for (const a of d.accounts) if (a !== main) { const list = potsIn(a.id), total = worth(a); out.push({ account: a, main: false, total, pots: list, free: total - sum(list) }); }
  const lost = pots.filter((p) => p.no.start > 0).map((p) => pot(p.c, p.no.start));
  if (lost.length) out.push({ account: null, main: false, total: sum(lost), pots: lost, free: 0 });
  return out;
}
/** Everything there is. Money without a place may already be in one of the accounts, so it isn't counted again. */
export const everything = (list: Place[]) => list.reduce((n, p) => n + (p.account || p.main ? p.total : 0), 0);

/** Changes where a pot's new money goes. With moved, what was already in it goes along. */
export function setPlace(d: Data, id: string, accountId: string | null, moved: boolean, now: string, uid: () => string) {
  const c = d.categories.find((x) => x.id === id)!, before = whereIs(d, c);
  if (c.fund && c.fund.start && !c.fund.startIn && linked(d, c)) c.fund.startIn = c.accountId!;
  if (accountId) c.accountId = accountId; else delete c.accountId;
  const put = (to: string, amount: number) => d.accounts.find((a) => a.id === to)!.entries.push({ id: uid(), date: now, kind: 'in', amount, pot: id });
  if (moved && accountId) for (const [from, n] of Object.entries(before)) if (from !== accountId) {
    // Money that had no place joins the account's balance. What it started with is then there as well.
    if (!from && c.fund?.start) { const s = Math.min(n, c.fund.start); c.fund.startIn = accountId; d.accounts.find((a) => a.id === accountId)!.entries.push({ id: uid(), date: now, kind: 'in', amount: s }); if (n > s) put(accountId, n - s); continue; }
    if (from) put(from, -n);
    put(accountId, n);
  }
}

export interface Step { text: string; amount: number }
/** How the money in the bank came about since the last payday. */
export function bankSteps(d: Data, p: Period, s: Summary): Step[] {
  const txs = d.txs.filter((t) => inPeriod(t, p) && counts(d, p, t) && t.source !== 'use'), kind = (id: string | null) => d.categories.find((c) => c.id === id)?.kind ?? 'everyday', sum = (f: (k: string) => boolean) => txs.reduce((n, t) => (f(kind(t.categoryId)) ? n + t.amount : n), 0);
  const stays = new Set(d.categories.filter((c) => isPot(d, c) && (!linked(d, c) || mainAccount(d)?.id === c.accountId)).map((c) => c.id));
  const kept = s.kept + s.carried, save = (k: string) => k === 'save' || k === 'goal' || k === 'yearly';
  const all: Step[] = [{ text: s.plan.asOf ? 'Started with' : 'Pay', amount: s.plan.income }, { text: 'From last month', amount: kept }, { text: 'Everyday spending', amount: -sum((k) => k === 'everyday') }, { text: 'Bills paid', amount: -sum((k) => k === 'bill') }, { text: 'Moved to savings', amount: -sum(save) }];
  const here = [...stays].reduce((n, id) => { const c = d.categories.find((x) => x.id === id)!, w = whereIs(d, c); return n + unplaced(d, c).put + (mainAccount(d) ? w[mainAccount(d)!.id] ?? 0 : 0); }, 0);
  if (here) all.push({ text: 'Savings kept here', amount: here });
  return all.filter((x, i) => !i || x.amount);
}
/** What the app can't account for. Always 0, unless something is wrong. */
export function astray(d: Data, now: string): number {
  const p = periodAt(d, now), s = summarise(d, p, now);
  return bankSteps(d, p, s).reduce((n, x) => n + x.amount, 0) - (places(d, now)[0]?.total ?? 0);
}
