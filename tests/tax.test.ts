import { expect, it } from 'vitest';
import { takeHome } from '../src/lib/tax';
const pay = (gross: number, x = {}) => takeHome({ gross: gross * 100, retirement: 0, medical: 0, people: 0, uif: true, ...x });
it('matches a published example: R30 000 a month', () => expect(pay(30000)).toEqual({ tax: 468100, uif: 17712, net: 2514188, rate: 0.26 }));
it('takes no tax at the threshold of R99 000 a year', () => { expect(pay(8250).tax).toBe(0); expect(pay(8260).tax).toBeGreaterThan(0); });
it('joins up at every bracket edge', () => { for (const e of [245100, 383100, 530200, 695800, 887000, 1878600]) { const a = pay(e / 12).tax, b = pay((e + 12) / 12).tax; expect(b - a).toBeGreaterThanOrEqual(0); expect(b - a).toBeLessThan(150); } });
it('lowers tax for pension and medical aid', () => {
  expect(pay(30000, { retirement: 300000 }).tax).toBe(468100 - 78000);
  expect(pay(30000, { people: 3, medical: 200000 }).tax).toBe(468100 - 100600);
  expect(pay(30000, { retirement: 1000000 }).tax).toBe(pay(30000, { retirement: 825000 }).tax);
});
