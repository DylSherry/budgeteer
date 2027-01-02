/** Budget maths. Money is always whole cents. Dates are 'YYYY-MM-DD' in local time. */
import type { Review } from './statement';
import type { Pay } from './tax';
import { fillMonthly, landsOn, roomLeft } from './taxfree';
/** Goals and yearly expenses each have a pot that fills up month by month. */
export type Kind = 'bill' | 'yearly' | 'everyday' | 'save' | 'goal';
export const hasPot = (c?: { kind: Kind }) => c?.kind === 'goal' || c?.kind === 'yearly';
/** A target of 0 means there's no end to it. */
export interface Fund { target: number; by?: string; yearly?: boolean; start: number; /** Where the money was that it started with. */ startIn?: string }
export interface Category { id: string; name: string; icon: string; kind: Kind; accountId?: string; archived?: boolean; fund?: Fund; /** Shares the amount of this category instead of having its own. One level deep. */ parentId?: string; /** An own limit inside the category it's part of. */ limit?: number; /** Keeps unspent money for the next month, since the period starting on this day. */ keep?: string; /** Tax-free savings that fill the yearly limit as soon as they can, instead of evenly over the year. */ fast?: boolean; /** Growth a year to show in the forecast. */ rate?: number; /** Day of the month a bill comes off. 31 is the last day. */ day?: number }
/** income is take-home pay. pay is what it was worked out from, if it was entered before tax. */
export interface Plan { income: number; /** income is what was in the account on this day, so earlier spending is already out of it. */ asOf?: string; pay?: Pay; alloc: Record<string, number>; /** Savings and goals that share whatever isn't planned, first one first. */ flow?: string[] }
/** 'put' and 'tick' fill a goal, and 'use' spends what's in it, so it doesn't count against the month. 'back' is money taken out of savings to spend; its amount is negative. Positive amounts are money spent. Negative amounts are refunds or downward corrections. */
export interface Tx { id: string; date: string; amount: number; categoryId: string | null; note: string; source: 'quick' | 'import' | 'total' | 'tick' | 'back' | 'put' | 'use'; ref?: string; /** Set when it's known whether this counts against the budget. */ counts?: boolean }
export interface Entry { id: string; date: string; kind: 'balance' | 'in'; amount: number; txId?: string; /** Money moved here for this goal. */ pot?: string }
export type AccountType = 'spending' | 'savings' | 'taxfree' | 'investment';
export interface Account { id: string; name: string; type: AccountType; entries: Entry[] }
export interface Data {
  v: 1; payday: number; lockMinutes: number; lastBackup: string | null; created: string;
  /** Set when the first pay is still coming: money has to last from this date to payday in that month ('2027-01'). */
  first?: { from: string; month: string };
  categories: Category[]; plans: Record<string, Plan>; txs: Tx[]; accounts: Account[]; rules: Record<string, string>;
  /** A statement that's still being sorted. Kept here so locking or closing doesn't lose it. */
  draft?: Review[];
  /** Set when something worth keeping hasn't been backed up yet. */
  backupDue?: boolean;
  /** Money brought over from the month before, by the start of the period it was added to. */
  carried?: Record<string, number>;
  /** Spending that was typed but not saved, offered again on the same day. */
  typing?: { on: string; amount: number; categoryId: string | null; note: string; date: string };
  /** Sections of the plan that are folded away. */
  folded?: Kind[];
  /** The mark on the lines has been explained. */
  knowsMark?: boolean;
  /** Ticks have been explained. */
  knowsTick?: boolean;
  /** What was changed lately, newest first. */
  log?: { at: number; text: string; effect?: string }[];
  /** Amounts moved between categories for one month only, by the start of its period. */
  moves?: Record<string, Record<string, number>>;
  /** What came in on a payday when it wasn't the usual pay, by the start of its period. */
  got?: Record<string, number>;
  /** Start of the last period whose pay was checked. */
  paid?: string;
  /** What was put into tax-free accounts that the app didn't see, by tax year and in total. */
  taxfree?: { years: Record<string, number>; life: number };
  /** Start of the last period whose leftover money was dealt with. */
  settled?: string;
}
export interface Period { start: string; end: string; days: number }

export const uid = () => crypto.randomUUID();
const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m, d)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
export const today = () => { const t = new Date(); return iso(t.getFullYear(), t.getMonth(), t.getDate()); };
const parts = (s: string) => s.split('-').map(Number) as [number, number, number];
const ms = (s: string) => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const [y, m, d] = parts(s); return iso(y, m - 1, d + n); };
export const dayDiff = (a: string, b: string) => Math.round((ms(b) - ms(a)) / 864e5);
export const showDate = (s: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => new Intl.DateTimeFormat('en-ZA', { ...o, timeZone: 'UTC' }).format(ms(s)).replace(/\b0(?=\d\b)/, '');

/** Payday in a given month. Payday 31 means the last day of shorter months. */
const paydayIn = (y: number, m: number, payday: number) => { const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return iso(y, m, Math.min(payday, last)); };
/** The payday-to-payday stretch that holds a date. */
export function periodOf(date: string, payday: number): Period {
  const [y, m] = parts(date);
  let start = paydayIn(y, m - 1, payday), next = paydayIn(y, m, payday);
  if (date < start) { next = start; start = paydayIn(y, m - 2, payday); }
  return { start, end: addDays(next, -1), days: dayDiff(start, next) };
}

/** The day of the first pay, when one was set. */
export const firstPay = (d: Pick<Data, 'payday' | 'first'>) => { if (!d.first) return null; const [y, m] = d.first.month.split('-').map(Number) as [number, number]; return paydayIn(y, m - 1, d.payday); };
/** The period that holds a date, with the wait for a first pay as one long stretch. */
export function periodAt(d: Pick<Data, 'payday' | 'first'>, date: string): Period {
  const p = periodOf(date, d.payday), pay = firstPay(d), from = d.first?.from;
  if (!pay || !from || date >= pay || from >= pay) return p;
  if (date >= from) return { start: from, end: addDays(pay, -1), days: dayDiff(from, pay) };
  if (p.end < from) return p;
  return { start: p.start, end: addDays(from, -1), days: dayDiff(p.start, from) };
}
export const isWaiting = (d: Pick<Data, 'payday' | 'first'>, now: string) => { const pay = firstPay(d); return !!pay && now < pay; };
/** The next few paydays, for choosing the first one. */
export function comingPaydays(payday: number, now: string, n = 3): string[] {
  const out: string[] = []; let at = now;
  while (out.length < n) { at = addDays(periodOf(at, payday).end, 1); out.push(at); }
  return out;
}

/** The plan in force for a period: its own, or the latest one before it. Old months keep the plan they had. */
export function planFor(d: Data, p: Period): Plan {
  if (isHistory(d, p)) return { income: 0, alloc: {} };
  const keys = Object.keys(d.plans).sort();
  const key = keys.filter((k) => k <= p.end).at(-1);
  return key ? d.plans[key]! : { income: 0, alloc: {} };
}
/** Before any budget existed: spending to look back on, with nothing to compare it to. */
export const isHistory = (d: Data, p: Period) => { const first = Object.keys(d.plans).sort()[0]; return (!!first && p.end < first) || (!!d.first && p.end < d.first.from); };
const asOf = (d: Data, p: Period) => planFor(d, p).asOf ?? (d.first?.from === p.start ? d.first.from : undefined);
export const isImported = (t: Pick<Tx, 'ref'>) => !!t.ref && !t.ref.startsWith('short:');
/** Whether spending counts against its period. What had already left the account when the balance was entered doesn't. */
export function counts(d: Data, p: Period, t: Pick<Tx, 'date' | 'ref' | 'counts'>): boolean {
  if (t.counts !== undefined) return t.counts;
  const from = asOf(d, p);
  return !from || t.date > from || (t.date === from && !isImported(t));
}
/** Starts the current stretch from what's in the account now. What's left in each category stays the same. */
export function setBalance(d: Data, p: Period, amount: number, now: string) {
  const s = summarise(d, p, now);
  for (const t of d.txs) if (inPeriod(t, p) && counts(d, p, t)) t.counts = false;
  editPlan(d, p, (plan) => {
    plan.income = amount; plan.asOf = now; delete plan.pay;
    for (const l of s.lines) if ((l.alloc && l.spent) || l.kept) plan.alloc[l.cat.id] = Math.max(0, l.left);
  });
}
export function editPlan(d: Data, p: Period, change: (plan: Plan) => void) {
  const now = planFor(d, p), plan = copyPlan(now);
  change(plan);
  for (const k of Object.keys(d.plans)) if (k > p.start && k <= p.end) delete d.plans[k];
  d.plans[p.start] = plan;
}

const copyPlan = (p: Plan): Plan => ({ income: p.income, alloc: { ...p.alloc }, ...(p.pay ? { pay: { ...p.pay } } : {}), ...(p.asOf ? { asOf: p.asOf } : {}), ...(p.flow ? { flow: [...p.flow] } : {}) });
/** Sets or clears the first payday. The salary plan waits for that day, and until then there's a plan for the money at hand. */
export function setFirstPay(d: Data, date: string | null, now: string) {
  const waiting = isWaiting(d, now), current = periodAt(d, now), hand = waiting ? copyPlan(planFor(d, current)) : { income: 0, alloc: {} };
  const salary = copyPlan(planFor(d, waiting ? periodAt(d, firstPay(d)!) : current));
  const from = waiting ? d.first!.from : current.start > d.created ? current.start : d.created;
  for (const k of Object.keys(d.plans)) if (k >= from) delete d.plans[k];
  if (date) { d.first = { from, month: date.slice(0, 7) }; d.plans[from] = hand; d.plans[date] = salary; }
  else { delete d.first; d.plans[periodAt(d, now).start] = salary; }
}
export function setPayday(d: Data, payday: number, now: string) {
  if (!isWaiting(d, now)) { d.payday = payday; return; }
  const next = { payday, first: d.first! }, hand = copyPlan(planFor(d, periodAt(d, now))), salary = copyPlan(planFor(d, periodAt(d, firstPay(d)!)));
  const from = d.first!.from;
  // Moving payday earlier can put this month's in the past; the first pay is then the one after it.
  const pay = firstPay(next)! > now ? firstPay(next)! : comingPaydays(payday, now, 1)[0]!;
  for (const k of Object.keys(d.plans)) if (k >= from) delete d.plans[k];
  d.payday = payday; d.first = { from, month: pay.slice(0, 7) }; d.plans[from] = hand; d.plans[pay] = salary;
}

/** When a bill comes off in a period: the next time, or the last one if they've all passed. */
export function dueOn(c: Category, p: Period, now: string): string | null {
  if (!c.day) return null;
  const [y, m] = parts(p.start), dates: string[] = [];
  for (let i = 0, d = paydayIn(y, m - 1, c.day); d <= p.end; d = paydayIn(y, m - 1 + ++i, c.day)) if (d >= p.start) dates.push(d);
  return dates.find((d) => d >= now) ?? dates.at(-1) ?? null;
}

export const inPeriod = (t: { date: string }, p: Period) => t.date >= p.start && t.date <= p.end;
export interface Line { cat: Category; alloc: number; spent: number; left: number; /** Unspent money from earlier months. */ kept: number; /** Fills itself with whatever isn't planned. */ auto: boolean; parts: Line[] }
export interface Summary { plan: Plan; lines: Line[]; planned: number; unassigned: number; uncategorised: number; left: number; daysLeft: number; elapsed: number; perDay: number; everydayPlan: number; everydaySpent: number; back: number; carried: number; kept: number }

/** The value kept for a period, by any day inside it. */
const within = <T>(r: Record<string, T> | undefined, p: Period) => { const k = Object.keys(r ?? {}).find((x) => x >= p.start && x <= p.end); return k ? r![k] : undefined; };
/** The category whose amount this one uses. */
export const rootOf = (d: Data, id: string | null) => { const c = d.categories.find((x) => x.id === id); return (c?.parentId && d.categories.find((x) => x.id === c.parentId)) || c; };
export const partsOf = (d: Data, id: string) => d.categories.filter((c) => c.parentId === id);
const flows = (d: Data, plan: Plan) => (plan.flow ?? []).map((id) => d.categories.find((c) => c.id === id)).filter((c): c is Category => !!c && !c.archived && (c.kind === 'save' || c.kind === 'goal'));
/** Everyone's amount for a month. What isn't planned goes to the first in line, up to what it can take, then to the next. */
export function allocate(d: Data, plan: Plan, cap: (c: Category) => number, moved: Record<string, number> = {}, spent?: { has(id: string): boolean }): Record<string, number> {
  const line = flows(d, plan), auto = new Set(line.map((c) => c.id)), out: Record<string, number> = {};
  // A removed category only holds money in a month it was used in.
  for (const c of d.categories) if (!c.parentId && !auto.has(c.id) && (!c.archived || spent?.has(c.id))) { const n = Math.max(0, (plan.alloc[c.id] ?? 0) + (moved[c.id] ?? 0)); if (n) out[c.id] = n; }
  let room = Math.max(0, plan.income - Object.values(out).reduce((a, b) => a + b, 0));
  for (const c of line) { const n = Math.min(room, cap(c)); out[c.id] = n; room -= n; }
  return out;
}
/** What a category can still take in at the start of a period: until its target, or its tax-free limit. */
const canTake = (d: Data, p: Period) => (c: Category) => (c.fund?.target ? Math.max(0, c.fund.target - inPot(d, c, p.start)) : d.accounts.find((a) => a.id === c.accountId)?.type === 'taxfree' ? (c.fast ? roomLeft(d, landsOn(p), addDays(p.start, -1)) : fillMonthly(d, p)) : Infinity);

export function summarise(d: Data, p: Period, now: string): Summary {
  const own = planFor(d, p), got = within(d.got, p), plan = got === undefined ? own : { ...own, income: got }, spent = new Map<string | null, number>();
  let back = 0;
  for (const t of d.txs) if (inPeriod(t, p) && counts(d, p, t)) if (t.source === 'back') back -= t.amount; else if (t.source !== 'use') spent.set(t.categoryId, (spent.get(t.categoryId) ?? 0) + t.amount);
  const alloc = allocate(d, plan, canTake(d, p), within(d.moves, p), { has: (id) => !!spent.get(id) || partsOf(d, id).some((c) => !!spent.get(c.id)) }), auto = new Set(flows(d, plan).map((c) => c.id)), kept = keptInto(d, p, now);
  const lines = d.categories.filter((c) => !(c.parentId && d.categories.some((x) => x.id === c.parentId))).map((cat): Line => {
    const parts = partsOf(d, cat.id).map((c): Line => { const n = spent.get(c.id) ?? 0; return { cat: c, alloc: c.limit ?? 0, spent: n, left: (c.limit ?? 0) - n, kept: 0, auto: false, parts: [] }; }).filter((l) => !l.cat.archived || l.spent);
    const a = alloc[cat.id] ?? 0, k = kept[cat.id] ?? 0, n = (spent.get(cat.id) ?? 0) + parts.reduce((x, l) => x + l.spent, 0);
    return { cat, alloc: a, spent: n, left: a + k - n, kept: k, auto: auto.has(cat.id), parts };
  }).filter((l) => !l.cat.archived || l.spent);
  const planned = lines.reduce((n, l) => n + l.alloc, 0), uncategorised = spent.get(null) ?? 0;
  const everyday = lines.filter((l) => l.cat.kind === 'everyday');
  // Going over on a bill or saving more than planned leaves less for everyday spending.
  const over = lines.filter((l) => l.cat.kind !== 'everyday').reduce((n, l) => n + Math.max(0, -l.left), 0);
  const carried = carriedIn(d, p), left = everyday.reduce((n, l) => n + l.left, 0) - uncategorised - over + back + carried;
  const daysLeft = now > p.end ? 0 : now < p.start ? p.days : dayDiff(now, p.end) + 1;
  return {
    plan, lines, planned, back, carried, kept: everyday.reduce((n, l) => n + l.kept, 0), unassigned: plan.income - planned, uncategorised, left, daysLeft, elapsed: p.days - daysLeft,
    perDay: daysLeft ? Math.max(0, Math.floor(left / daysLeft)) : 0,
    everydayPlan: everyday.reduce((n, l) => n + l.alloc, 0), everydaySpent: everyday.reduce((n, l) => n + l.spent, 0) + uncategorised,
  };
}
/** A category's line, also when it's part of another. */
export const lineOf = (s: Summary, id: string | null): Line | undefined => s.lines.find((l) => l.cat.id === id) ?? s.lines.flatMap((l) => l.parts).find((l) => l.cat.id === id);
/** Unspent money that categories keep from the month before. Never more than that month really had left. */
function keptInto(d: Data, p: Period, now: string): Record<string, number> {
  const q = periodAt(d, addDays(p.start, -1)), cats = d.categories.filter((c) => c.keep && !c.archived && !c.parentId && c.kind === 'everyday' && c.keep <= q.start);
  // A balance typed in this month already has it in it.
  if (!cats.length || isHistory(d, q) || (planFor(d, p).asOf ?? '') >= p.start) return {};
  const s = summarise(d, q, now), out: Record<string, number> = {}; let real = Math.max(0, s.left);
  for (const c of cats) { const n = Math.min(real, Math.max(0, s.lines.find((l) => l.cat.id === c.id)?.left ?? 0)); if (n) out[c.id] = n; real -= n; }
  return out;
}
/** Moves money to a category for this month only. From null, or from one that fills itself, it comes out of whatever is left. */
export function moveTo(d: Data, p: Period, to: string, from: string | null, amount: number) {
  const key = Object.keys(d.moves ?? {}).find((k) => k >= p.start && k <= p.end) ?? p.start, m = { ...d.moves?.[key] };
  m[to] = (m[to] ?? 0) + amount;
  if (from && !planFor(d, p).flow?.includes(from)) m[from] = (m[from] ?? 0) - amount;
  d.moves = { ...d.moves, [key]: m };
}
/** What was moved to or from a category this month. */
export const movedBy = (d: Data, p: Period, id: string) => within(d.moves, p)?.[id] ?? 0;
/** Notes what came in on payday. For this month only, or as the pay from now on. */
export function confirmPay(d: Data, p: Period, amount: number, always: boolean) {
  d.paid = p.start;
  if (d.got) for (const k of Object.keys(d.got)) if (k >= p.start && k <= p.end) delete d.got[k];
  if (amount === planFor(d, p).income) return;
  if (always) editPlan(d, p, (x) => { x.income = amount; delete x.pay; }); else d.got = { ...d.got, [p.start]: amount };
}
/** Puts a category inside another, or takes it out. Its amount joins the other's in every month, so old months still add up. */
export function putInside(d: Data, id: string, parentId: string | null) {
  const c = d.categories.find((x) => x.id === id)!;
  if (!parentId) { delete c.parentId; delete c.limit; return; }
  if (c.parentId === parentId || parentId === id) return;
  c.parentId = parentId; delete c.keep;
  for (const x of partsOf(d, id)) x.parentId = parentId;
  for (const r of [...Object.values(d.plans).map((x) => x.alloc), ...Object.values(d.moves ?? {})]) if (r[id]) { r[parentId] = (r[parentId] ?? 0) + r[id]; delete r[id]; }
}
const carriedIn = (d: Data, p: Period) => Object.entries(d.carried ?? {}).reduce((n, [k, v]) => (k >= p.start && k <= p.end ? n + v : n), 0);
/** Whole rands left over from the month before, until someone says what should happen to them. */
export function leftover(d: Data, now: string): number {
  const p = periodAt(d, now), q = periodAt(d, addDays(p.start, -1));
  // A balance typed in this month already has the leftovers in it.
  if ((d.settled && d.settled >= p.start) || isHistory(d, q) || (planFor(d, p).asOf ?? '') >= p.start) return 0;
  const s = summarise(d, q, now);
  const kept = s.lines.reduce((n, l) => (l.cat.keep && l.cat.keep <= q.start ? n + Math.max(0, l.left) : n), 0);
  return s.everydayPlan ? Math.max(0, Math.floor((s.left - kept) / 100) * 100) : 0;
}
/** Adds leftover money to this month, puts it in a savings or goal category, or leaves it out. */
export function settle(d: Data, now: string, amount: number, to: 'month' | 'leave' | { save: string }) {
  const p = periodAt(d, now);
  d.settled = p.start;
  if (d.carried) for (const k of Object.keys(d.carried)) if (k >= p.start && k <= p.end) delete d.carried[k];
  if (to === 'month') d.carried = { ...d.carried, [p.start]: amount };
  else if (to !== 'leave') {
    // It's last month's money, so it counts there, but it reaches the account today.
    const id = uid(); putTx(d, { id, date: addDays(p.start, -1), amount, categoryId: to.save, note: 'Left from last month', source: hasPot(d.categories.find((c) => c.id === to.save)) ? 'put' : 'quick' });
    for (const a of d.accounts) for (const e of a.entries) if (e.txId === id) e.date = now;
  }
}

/** Rough shares of take-home pay to start from, in percent. */
const SHARES: Record<string, number> = { home: 30, power: 4, phone: 3, shield: 4, repeat: 1.5, gym: 2.5, cart: 14, car: 9, food: 5, fun: 4, clothes: 3, health: 3, selfcare: 2, sport: 2, hockey: 2, climbing: 2, gift: 1.5 };
/** Starting amounts for categories that have none: what was spent before, or else a rough share of the money. Never more than what's still unplanned. */
export function suggestPlan(d: Data, p: Period, now: string): Record<string, number> {
  const plan = planFor(d, p), wait = isWaiting(d, now) && p.start === periodAt(d, now).start;
  const live = d.categories.filter((c) => !c.archived && !c.parentId && !plan.flow?.includes(c.id)), empty = live.filter((c) => !plan.alloc[c.id] && (!wait || c.kind === 'everyday'));
  const room = plan.income - live.reduce((n, c) => n + (plan.alloc[c.id] ?? 0), 0), saves = live.filter((c) => c.kind === 'save').length;
  if (room <= 0 || !empty.length) return {};
  const real = d.txs.filter((t) => t.categoryId && t.source !== 'back' && t.source !== 'use');
  const months: Tx[][] = [];
  for (let q = periodAt(d, addDays(periodAt(d, now).start, -1)), i = 0; i < 3; i++, q = periodAt(d, addDays(q.start, -1))) { const txs = real.filter((t) => inPeriod(t, q)); if (txs.length) months.push(txs); }
  const before = (c: Category) => (months.length ? months.flat().reduce((n, t) => (rootOf(d, t.categoryId)?.id === c.id ? n + t.amount : n), 0) / months.length : 0);
  const want = empty.map((c) => {
    const past = before(c);
    return { c, n: c.fund ? monthlyNeed(d, c, p) ?? 0 : past > 0 ? Math.ceil(past / 5000) * 5000 : plan.income * (c.kind === 'save' ? 10 / saves : SHARES[c.icon] ?? 3) / 100 };
  });
  const total = want.reduce((n, w) => n + w.n, 0);
  if (!total) return {};
  // Before a first pay, only everyday spending is planned, so it shares all the money.
  const scale = wait ? room / total : Math.min(1, room / total);
  return Object.fromEntries(want.map(({ c, n }) => [c.id, c.fund && scale === 1 ? n : Math.floor((n * scale) / 5000) * 5000] as const).filter(([, n]) => n > 0));
}
/** Everyday spending on each day of the period. */
export function daily(d: Data, p: Period): number[] {
  const kinds = new Map(d.categories.map((c) => [c.id, c.kind])), out = Array<number>(p.days).fill(0);
  for (const t of d.txs) if (inPeriod(t, p) && counts(d, p, t) && (t.categoryId === null || kinds.get(t.categoryId) === 'everyday')) out[dayDiff(p.start, t.date)]! += t.amount;
  return out.map((n) => Math.max(0, n));
}
export type Pace = 'none' | 'ok' | 'fast' | 'over';
export function pace(l: Line, s: Summary, p: Period): Pace {
  if (l.left < 0) return 'over';
  if (!l.alloc || !l.spent) return 'none';
  // Money that's kept from month to month is meant to go in bursts.
  if (l.cat.keep) return 'ok';
  // The first few days say nothing about pace.
  if (s.daysLeft === 0 || s.elapsed < 3) return 'ok';
  return l.spent > l.alloc * ((s.elapsed + 1) / p.days) * 1.15 ? 'fast' : 'ok';
}

/** Adds or replaces a transaction. Money sent to a category with a linked account also goes into that account. */
export function putTx(d: Data, t: Tx) {
  dropEntry(d, t.id);
  const i = d.txs.findIndex((x) => x.id === t.id);
  if (i < 0) d.txs.push(t); else d.txs[i] = t;
  const accountId = d.categories.find((c) => c.id === t.categoryId)?.accountId;
  // Setting money aside in the account it's already in changes nothing there.
  d.accounts.find((a) => a.id === accountId && a.type !== 'spending')?.entries.push({ id: uid(), date: t.date, kind: 'in', amount: t.source === 'use' ? -t.amount : t.amount, txId: t.id });
}

/** What's in a goal's pot, optionally only up to a date. */
export function inPot(d: Data, c: Category, before?: string): number {
  return (c.fund?.start ?? 0) + d.txs.reduce((n, t) => (t.categoryId !== c.id || (before && t.date >= before) ? n : t.source === 'use' ? n - t.amount : n + t.amount), 0);
}
/** What to put away each month, counting from a period, to have it all by the due date. */
export function monthlyNeed(d: Data, c: Category, p: Period): number | null {
  if (!c.fund?.by || !c.fund.target) return null;
  let n = 1; for (let q = periodAt(d, addDays(p.end, 1)); q.start <= c.fund.by && n < 600; q = periodAt(d, addDays(q.end, 1))) n++;
  return Math.max(0, Math.ceil((c.fund.target - inPot(d, c, p.start)) / n / 100) * 100);
}
const shortId = (id: string) => `short:${id}`;
/** Spends from a goal's pot. Anything the pot can't cover comes out of this month's money. Returns that part. */
export function payFrom(d: Data, t: Tx): number {
  const old = d.txs.some((x) => x.id === t.id);
  removeTx(d, t.id);
  const c = d.categories.find((x) => x.id === t.categoryId)!, short = Math.max(0, t.amount - Math.max(0, inPot(d, c)));
  if (short) putTx(d, { id: uid(), date: t.date, amount: short, categoryId: c.id, note: 'Added to cover it', source: 'put', ref: shortId(t.id) });
  putTx(d, { ...t, source: 'use' });
  // Paying a yearly cost close to its date moves it on to next year.
  if (!old && c.fund?.yearly && c.fund.by && c.fund.target && t.amount >= c.fund.target * 0.9 && dayDiff(t.date, c.fund.by) < 200) { const [y, m, day] = parts(c.fund.by); c.fund.by = iso(y + 1, m - 1, m === 2 && day === 29 ? 28 : day); }
  return short;
}
/** Money that left for good, without transfers to savings and goals. */
export function spentOf(d: Data, txs: Tx[]): number {
  const pots = new Set(d.categories.filter((c) => c.kind === 'save' || hasPot(c)).map((c) => c.id));
  return txs.reduce((n, t) => (t.categoryId && pots.has(t.categoryId) && t.source !== 'use' ? n : n + t.amount), 0);
}
/** Money moved to or from savings and goals. It isn't spending. */
export const isMove = (d: Data, t: Tx) => { const c = d.categories.find((x) => x.id === t.categoryId); return !!c && (c.kind === 'save' || hasPot(c)) && t.source !== 'use'; };
/** Finds spending in every month by shop, note, category or amount. Every word has to match. Newest first. */
export function search(d: Data, text: string): Tx[] {
  const plain = text.toLowerCase().replace(/(\d)[\s\u00a0](?=\d{3}(?!\d))/g, '$1').replace(/(^|\s)r\s*(?=\d)/g, '$1'), words = plain.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const names = new Map(d.categories.map((c) => [c.id, `${c.name} ${c.parentId ? rootOf(d, c.id)!.name : ''}`.toLowerCase()]));
  const fits = (t: Tx, w: string) => {
    if (`${t.note.toLowerCase()} ${t.categoryId ? names.get(t.categoryId) ?? '' : 'no category'}`.includes(w)) return true;
    if (!/^\d+([.,]\d{0,2})?$/.test(w)) return false;
    const [r, c] = w.split(/[.,]/), cents = Math.abs(t.amount);
    return Math.floor(cents / 100) === Number(r) && pad(cents % 100).startsWith(c ?? '');
  };
  return d.txs.filter((t) => words.every((w) => fits(t, w))).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
export interface Change { cat: Category | null; now: number; before: number }
/** Everyday spending against the month before, up to the same day of it. Null when there's no full month to compare with. */
export function compare(d: Data, p: Period, now: string): { rows: Change[]; now: number; before: number } | null {
  const q = periodAt(d, addDays(p.start, -1)), oldest = d.txs.reduce((m, t) => (t.date < m ? t.date : m), now);
  if (oldest > addDays(q.start, 3)) return null;
  const end = now < p.end ? addDays(q.start, dayDiff(p.start, now)) : q.end, sums = new Map<string | null, [number, number]>();
  for (const t of d.txs) {
    const i = inPeriod(t, p) ? 0 : inPeriod(t, q) && t.date <= end ? 1 : null;
    if (i === null || (t.categoryId && d.categories.find((c) => c.id === t.categoryId)?.kind !== 'everyday')) continue;
    const id = rootOf(d, t.categoryId)?.id ?? null, s = sums.get(id) ?? [0, 0]; s[i] += t.amount; sums.set(id, s);
  }
  const rows = [...sums].map(([id, [a, b]]) => ({ cat: d.categories.find((c) => c.id === id) ?? null, now: a, before: b })).sort((a, b) => Math.abs(b.now - b.before) - Math.abs(a.now - a.before));
  const before = rows.reduce((n, r) => n + r.before, 0);
  return before > 0 ? { rows, now: rows.reduce((n, r) => n + r.now, 0), before } : null;
}
export function removeTx(d: Data, id: string) {
  for (const t of d.txs) if (t.id === id || t.ref === shortId(id)) dropEntry(d, t.id);
  d.txs = d.txs.filter((t) => t.id !== id && t.ref !== shortId(id));
}
function dropEntry(d: Data, txId: string) { for (const a of d.accounts) if (a.entries.some((e) => e.txId === txId)) a.entries = a.entries.filter((e) => e.txId !== txId); }

const clampTo = (date: string, p: Period) => (date < p.start ? p.start : date > p.end ? p.end : date);
/** Ticks a bill or transfer as done for its remaining amount, or takes the tick back. Returns false if the money came from other entries. */
export function toggleDone(d: Data, categoryId: string, p: Period, now: string): boolean {
  const line = summarise(d, p, now).lines.find((l) => l.cat.id === categoryId);
  if (!line) return false;
  if (line.left > 0) { putTx(d, { id: uid(), date: clampTo(now, p), amount: line.left, categoryId, note: '', source: 'tick' }); return true; }
  const ticks = d.txs.filter((t) => t.categoryId === categoryId && t.source === 'tick' && inPeriod(t, p));
  ticks.forEach((t) => removeTx(d, t.id));
  return ticks.length > 0;
}
/** Makes a category's spending for the period add up to a typed total. */
export function setTotal(d: Data, categoryId: string, p: Period, total: number, now: string) {
  for (const t of d.txs.filter((x) => x.source === 'total' && x.categoryId === categoryId && inPeriod(x, p))) removeTx(d, t.id);
  const ids = [categoryId, ...partsOf(d, categoryId).map((c) => c.id)], spent = d.txs.filter((t) => ids.includes(t.categoryId ?? '') && t.source !== 'back' && inPeriod(t, p) && counts(d, p, t)).reduce((n, t) => n + t.amount, 0);
  if (total !== spent) putTx(d, { id: uid(), date: clampTo(now, p), amount: total - spent, categoryId, note: 'Set as a total', source: 'total' });
}
/** Takes money out of a savings account and back into this month's everyday money. */
export function takeOut(d: Data, categoryId: string, amount: number, date: string) {
  putTx(d, { id: uid(), date, amount: -amount, categoryId, note: `From ${d.categories.find((c) => c.id === categoryId)!.name}`, source: 'back' });
}
export function removeCategory(d: Data, id: string, p: Period) {
  for (const c of partsOf(d, id)) putInside(d, c.id, null);
  if (d.txs.some((t) => t.categoryId === id)) d.categories.find((c) => c.id === id)!.archived = true;
  else d.categories = d.categories.filter((c) => c.id !== id);
  const clear = (plan: Plan) => { delete plan.alloc[id]; if (plan.flow) plan.flow = plan.flow.filter((x) => x !== id); };
  editPlan(d, p, clear);
  // Plans that start later lose it too.
  for (const [k, plan] of Object.entries(d.plans)) if (k > p.end) clear(plan);
  for (const [k, v] of Object.entries(d.rules)) if (v === id) delete d.rules[k];
}
export function removeAccount(d: Data, id: string) {
  d.accounts = d.accounts.filter((a) => a.id !== id);
  for (const c of d.categories) if (c.accountId === id) delete c.accountId;
}

const ordered = (a: Account) => a.entries.map((e, i) => ({ e, i })).sort((x, y) => (x.e.date < y.e.date ? -1 : x.e.date > y.e.date ? 1 : x.i - y.i)).map((x) => x.e);
export interface Point { date: string; value: number }
/** What the account held after each day with an entry. */
export function series(a: Account): Point[] {
  const out: Point[] = []; let v = 0;
  for (const e of ordered(a)) {
    v = e.kind === 'balance' ? e.amount : v + e.amount;
    if (out.at(-1)?.date === e.date) out.at(-1)!.value = v; else out.push({ date: e.date, value: v });
  }
  return out;
}
export const worth = (a: Account) => series(a).at(-1)?.value ?? 0;
/** Change since the first balance that wasn't money you moved in or out. Null until a second balance is recorded. */
export function growth(a: Account): number | null {
  const es = ordered(a), first = es.findIndex((e) => e.kind === 'balance');
  const last = es.findLastIndex((e) => e.kind === 'balance');
  if (first < 0 || last === first) return null;
  const moved = es.slice(first + 1, last).reduce((n, e) => n + (e.kind === 'in' ? e.amount : 0), 0);
  return es[last]!.amount - es[first]!.amount - moved;
}
/** All accounts added up, on every date any of them changed. */
export function totalSeries(accounts: Account[]): Point[] {
  const all = accounts.map(series), dates = [...new Set(all.flat().map((p) => p.date))].sort();
  return dates.map((date) => ({ date, value: all.reduce((n, s) => n + (s.filter((p) => p.date <= date).at(-1)?.value ?? 0), 0) }));
}

/** 'R 1 234.50'. Whole rands drop the cents unless they're asked for. */
export function money(c: number, cents = false): string {
  const n = Math.abs(Math.round(c)), r = String(Math.floor(n / 100)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
  return `${c < 0 && n ? '\u2212' : ''}R\u00a0${r}${cents || n % 100 ? `.${pad(n % 100)}` : ''}`;
}
/** For headline figures, where cents are noise. Rounds towards less money. */
export const rands = (c: number) => money(Math.floor(c / 100) * 100);

/** When a balance was last read off the account itself, not worked out from money moved. */
export const lastRead = (a: Account) => a.entries.reduce<string | null>((m, e) => (e.kind === 'balance' && (!m || e.date > m) ? e.date : m), null);
/** Accounts whose balance is from before this period. */
export const staleAccounts = (d: Data, now: string) => { const from = periodAt(d, now).start; return d.accounts.filter((a) => { const at = lastRead(a); return !!at && at < from; }); };
/** Something worth a small celebration that came from money moving, not from changing the plan. */
export function win(before: Data, after: Data, now: string): string | null {
  if (after.txs.length <= before.txs.length) return null;
  for (const c of after.categories) {
    const was = before.categories.find((x) => x.id === c.id);
    if (hasPot(c) && c.fund?.target && !c.archived && was?.fund?.target === c.fund.target && inPot(before, was) < c.fund.target && inPot(after, c) >= c.fund.target) return `${c.name} is fully saved`;
  }
  const p = periodAt(after, now), bills = (d: Data) => summarise(d, p, now).lines.filter((l) => l.cat.kind === 'bill' && l.alloc > 0);
  const all = bills(after);
  return all.length > 1 && all.every((l) => l.left <= 0) && bills(before).some((l) => l.left > 0) ? 'All bills paid' : null;
}

export function isData(x: unknown): x is Data {
  const d = x as Data;
  return !!d && d.v === 1 && Number.isInteger(d.payday) && [d.categories, d.txs, d.accounts].every(Array.isArray) && !!d.plans && !!d.rules
    && d.txs.every((t) => Number.isInteger(t.amount) && /^\d{4}-\d\d-\d\d$/.test(t.date)) && d.accounts.every((a) => Array.isArray(a.entries));
}
export const emptyData = (now: string): Data => ({ v: 1, payday: 25, lockMinutes: 2, lastBackup: null, created: now, categories: [], plans: {}, txs: [], accounts: [], rules: {} });
