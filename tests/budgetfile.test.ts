import { describe, expect, it } from 'vitest';
import { readBudget } from '../src/lib/budgetfile';
const sheet = `Paid into your bank\tR19,000\nNeeds\tR7,000\tx\n\nItem\tPer month\tType\tNote\nMedical aid\tR1,400\tNeed\nPetrol\tR600\tNeed\nCar service and licence\tR500\tNeed\nPhone\tR0\tNeed\nHockey\tR300\tWant\nLunches, eating out and fun\tR2,000\tWant\nGifts\tR250\tWant\nTax-free account\tR3,000\tSave\nEmergency fund, then land\tR5,000\tSave\tWhatever is left\nTotal\tR19,000\n`;
describe('reading a budget', () => {
  it('sorts the lines out', async () => {
    const b = (await readBudget(sheet))!; expect(b.income).toBe(1900000);
    expect(b.lines.map((l) => [l.name, l.kind, l.include])).toEqual([['Medical aid', 'bill', true], ['Petrol', 'everyday', true], ['Car service and licence', 'yearly', true], ['Phone', 'bill', false], ['Hockey', 'yearly', true], ['Fun', 'everyday', true], ['Gifts', 'everyday', true], ['Tax-free account', 'save', true], ['Emergency fund', 'goal', true], ['Land', 'goal', true]]);
    const by = (n: string) => b.lines.find((l) => l.name === n)!;
    expect(by('Fun').parts).toEqual(['Lunches', 'Eating out']); expect(by('Gifts').keep).toBe(true); expect(by('Hockey').target).toBe(30000 * 12);
    expect(by('Emergency fund')).toMatchObject({ flow: true, target: (140000 + 60000 + 50000 + 30000 + 200000 + 25000) * 3 }); expect(by('Land')).toMatchObject({ flow: true, target: 0 }); expect(by('Tax-free account').flow).toBe(false);
  });
  it('reads a CSV and a list without headings', async () => { expect((await readBudget('Category,Amount\nRent,"5,000.00"\nFood,2000\n'))!.lines.map((l) => l.amount)).toEqual([500000, 200000]); expect((await readBudget('Rent\t5000\nFood\t2000\nFun\t800'))!.lines).toHaveLength(3); });
  it('gives nothing for other files', async () => { expect(await readBudget('hello')).toBeNull(); expect(await readBudget('')).toBeNull(); await expect(readBudget(new Uint8Array([0x50, 0x4b, 3, 4, 0]))).rejects.toThrow(); });
});
