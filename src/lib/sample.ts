/** Made-up numbers for trying the app. Never saved. */
import { addDays, dayDiff, emptyData, periodOf, putTx, toggleDone, uid, type Data, type Kind } from './budget';

export const STARTERS: { name: string; icon: string; kind: Kind }[] = [
  { name: 'Rent', icon: 'home', kind: 'bill' }, { name: 'Electricity', icon: 'power', kind: 'bill' }, { name: 'Phone and data', icon: 'phone', kind: 'bill' }, { name: 'Insurance', icon: 'shield', kind: 'bill' }, { name: 'Subscriptions', icon: 'repeat', kind: 'bill' }, { name: 'Gym', icon: 'gym', kind: 'bill' },
  { name: 'Groceries', icon: 'cart', kind: 'everyday' }, { name: 'Transport', icon: 'car', kind: 'everyday' }, { name: 'Eating out', icon: 'food', kind: 'everyday' }, { name: 'Fun', icon: 'fun', kind: 'everyday' }, { name: 'Clothes', icon: 'clothes', kind: 'everyday' }, { name: 'Health', icon: 'health', kind: 'everyday' }, { name: 'Self-care', icon: 'selfcare', kind: 'everyday' }, { name: 'Sport', icon: 'sport', kind: 'everyday' }, { name: 'Gifts', icon: 'gift', kind: 'everyday' },
];
export function sample(now: string): Data {
  const d = emptyData(now), pick = (names: string[]) => names.map((n) => ({ id: uid(), ...STARTERS.find((s) => s.name === n)! }));
  d.payday = 15; d.lastBackup = now; d.knowsMark = true;
  d.categories = pick(['Rent', 'Phone and data', 'Subscriptions', 'Groceries', 'Transport', 'Eating out', 'Fun']);
  for (const [n, day] of [['Rent', 16], ['Phone and data', 20], ['Subscriptions', 5]] as const) d.categories.find((c) => c.name === n)!.day = day;
  const id = (n: string) => d.categories.find((c) => c.name === n)!.id, p = periodOf(now, d.payday);
  const months = (n: number) => addDays(now, -30 * n);
  const account = (name: string, type: 'savings' | 'taxfree' | 'investment', values: number[], inn: number) => {
    const a = { id: uid(), name, type, entries: values.flatMap((v, i) => { const date = months(values.length - 1 - i); return [...(i ? [{ id: uid(), date: addDays(date, -4), kind: 'in' as const, amount: inn }] : []), { id: uid(), date, kind: 'balance' as const, amount: v }]; }) };
    d.accounts.push(a);
    d.categories.push({ id: uid(), name, icon: type === 'savings' ? 'piggy' : type === 'taxfree' ? 'shield' : 'growth', kind: 'save', accountId: a.id });
  };
  account('Savings account', 'savings', [820000, 970000, 1121000, 1273500, 1427000, 1581200], 150000);
  account('Tax-free savings', 'taxfree', [1510000, 1622000, 1701500, 1838000, 1967400, 2074100], 100000);
  account('Unit trust', 'investment', [2240000, 2371000, 2338500, 2502000, 2611300, 2754800], 80000);
  d.categories.push({ id: uid(), name: 'Holiday', icon: 'travel', kind: 'goal', fund: { target: 1200000, by: addDays(now, 240), start: 450000 } }, { id: uid(), name: 'Club membership', icon: 'hockey', kind: 'yearly', fund: { target: 180000, by: addDays(now, 75), yearly: true, start: 120000 } });
  const alloc: Record<string, number> = {};
  for (const [n, v] of Object.entries({ Rent: 780000, 'Phone and data': 59900, Subscriptions: 34900, Groceries: 380000, Transport: 190000, 'Eating out': 140000, Fun: 110000, Holiday: 40000, 'Club membership': 20000, 'Savings account': 150000, 'Tax-free savings': 100000, 'Unit trust': 80000 })) alloc[id(n)] = v;
  d.plans[periodOf(addDays(p.start, -1), d.payday).start] = { income: 2100000, alloc };
  const spend: [number, string, number, string][] = [
    [0, 'Groceries', 84250, 'Monthly shop'], [1, 'Transport', 45000, 'Petrol'], [2, 'Eating out', 18900, 'Pizza'], [3, 'Groceries', 21480, ''], [4, 'Fun', 24000, 'Movies'], [5, 'Eating out', 6500, 'Coffee'],
    [6, 'Groceries', 39620, ''], [7, 'Transport', 8800, 'Ride home'], [8, 'Eating out', 32400, 'Dinner'], [9, 'Eating out', 27800, 'Lunch'], [10, 'Groceries', 28735, ''], [11, 'Fun', 15000, ''], [12, 'Transport', 42000, 'Petrol'], [13, 'Groceries', 17890, ''],
    [15, 'Eating out', 14500, ''], [17, 'Groceries', 33310, ''], [19, 'Fun', 19900, 'Game'], [21, 'Transport', 39000, 'Petrol'], [22, 'Groceries', 26400, ''], [25, 'Eating out', 12800, ''], [27, 'Groceries', 24150, ''],
  ];
  const gone = dayDiff(p.start, now);
  for (const back of [0, 1]) for (const [day, name, amount, note] of spend) {
    const start = back ? periodOf(addDays(p.start, -1), d.payday).start : p.start;
    if (back || day <= gone) putTx(d, { id: uid(), date: addDays(start, day), amount: back ? Math.round(amount * 1.08) : amount, categoryId: id(name), note, source: 'quick' });
  }
  for (const n of ['Rent', 'Phone and data']) toggleDone(d, id(n), p, addDays(p.start, Math.min(gone, 1)));
  return d;
}
