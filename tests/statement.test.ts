import { describe, expect, it } from 'vitest';
import { emptyData, putTx } from '../src/lib/budget';
import { iconFor, merchant, parseCsv, parseLines, readDate, readMoney, review } from '../src/lib/statement';

describe('reading', () => {
  it('reads dates and money', () => {
    expect(['2026/05/01', '01/05/2026', '20260501', '1 May 2026', '2026-05-01 12:30'].map(readDate)).toEqual(Array(5).fill('2026-05-01'));
    expect(readDate('31/02/2026')).toBeNull();
    expect(['R 1 234.50', '-1,234.50', '1234,50', '(5.00)', 'x'].map(readMoney)).toEqual([123450, -123450, 123450, -500, null]);
  });
  it('reads a CSV with in, out and fee columns', () => {
    const csv = 'Nr,Account,Posting Date,Transaction Date,Description,Original Description,Parent Category,Category,Money In,Money Out,Fee,Balance\n1,1,2026-12-27,2026-12-26,"Shop, Claremont",x,Food,Groceries,,-41.14,,100.00\n2,1,2026-12-27,2026-12-27,Salary,x,,,500.00,,,600.00\n3,1,2026-12-27,2026-12-27,Cash,x,,,,-100.00,-10.00,490.00\n';
    expect(parseCsv(csv)).toEqual([{ date: '2026-12-26', desc: 'Shop, Claremont', amount: 4114, balance: 10000 }, { date: '2026-12-27', desc: 'Salary', amount: -50000, balance: 60000 }, { date: '2026-12-27', desc: 'Cash', amount: 11000, balance: 49000 }]);
  });
  it('reads a CSV with one signed amount', () => expect(parseCsv('Date;Amount;Description\n2026/12/01;-20.00;Bus')).toEqual([{ date: '2026-12-01', desc: 'Bus', amount: 2000, balance: null }]));
  it('reads statement lines, using the balance to tell in from out', () => {
    const rows = parseLines(['Opening Balance:\tR43.93', 'Posting Date\tTransaction Date\tDescription\tMoney In (R)\tMoney Out (R)\tBalance (R)',
      '02/01/2026\t31/12/2025\tPick n Pay Claremont (Card 1111)\t-41.14\t2.79', '03/01/2026\t03/01/2026\tPayment Received: Someone\t1 700.00\t1 702.79', '04/01/2026\t04/01/2026\tSMS Fee\t5.00\t1 697.79', '05/01/2026\t05/01/2026\tCash Withdrawal\tCash\t-100.00\t-10.00\t1 587.79', '05/01/2026 05/01/2026 Uber Trip -87.79 1 500.00', 'Page 1 of 2']);
    expect(rows.map((r) => [r.date, r.desc, r.amount])).toEqual([['2025-12-31', 'Pick n Pay Claremont (Card 1111)', 4114], ['2026-01-03', 'Payment Received: Someone', -170000], ['2026-01-04', 'SMS Fee', 500], ['2026-01-05', 'Cash Withdrawal', 11000], ['2026-01-05', 'Uber Trip', 8779]]);
  });
});
it('skips what is already there and learns shops', () => {
  const d = emptyData('2026-12-01'); d.categories = [{ id: 'g', name: 'Groceries', icon: 'cart', kind: 'everyday' }, { id: 'x', name: 'X', icon: 'dot', kind: 'everyday' }];
  d.rules[merchant('Corner Shop (Card 1)')] = 'x';
  putTx(d, { id: '1', date: '2026-12-10', amount: 5000, categoryId: 'g', note: '', source: 'quick' });
  const rows = [{ date: '2026-12-11', desc: 'Checkers', amount: 5000, balance: 1 }, { date: '2026-12-11', desc: 'Checkers', amount: 5000, balance: 1 }, { date: '2026-12-12', desc: 'Corner Shop (Card 9)', amount: 100, balance: 1 }, { date: '2026-12-12', desc: 'Pay', amount: -100, balance: 1 }];
  const first = review(d, rows);
  expect(first.map((r) => [r.why, r.categoryId])).toEqual([['added', 'g'], ['', 'g'], ['', 'x'], ['in', null]]);
  first.filter((r) => r.include).forEach((r, i) => putTx(d, { id: `i${i}`, date: r.date, amount: r.amount, categoryId: r.categoryId, note: r.desc, source: 'import', ref: r.ref }));
  expect(review(d, rows).filter((r) => r.include)).toHaveLength(0);
});

it('category names get a fitting icon', () => {
  for (const [name, icon] of [['Hockey club', 'hockey'], ['Vacation', 'travel'], ['Self-care', 'selfcare'], ['Rent', 'home'], ['Car insurance', 'shield'], ['Emergency fund', 'piggy'], ['Medical aid', 'health'], ['Eating out', 'food'], ['Phone and data', 'phone'], ['Climbing gym', 'climbing'], ['Netflix', 'repeat'], ['Alcohol', 'beer'], ['Nicotine', 'pouches'], ['Velo', 'pouches'], ['Zzz', null]] as const) expect([name, iconFor(name)]).toEqual([name, icon]);
});
