/** South African tax on a monthly salary. SARS rates for 1 March 2026 to 28 February 2027, for people under 65. Cents throughout. */
export interface Pay { gross: number; retirement: number; medical: number; people: number; uif: boolean }
export const TAX_YEAR = { name: '2026/27', ends: '2027-02-28' };
const R = 100;
/** Taxable income above, tax on that much, rate on the rest. */
const BRACKETS: [number, number, number][] = [[0, 0, 0.18], [245_100, 44_118, 0.26], [383_100, 79_998, 0.31], [530_200, 125_599, 0.36], [695_800, 185_215, 0.39], [887_000, 259_783, 0.41], [1_878_600, 666_339, 0.45]];
const REBATE = 17_820, RETIRE_SHARE = 0.275, RETIRE_MAX = 430_000, MEDICAL_FIRST_TWO = 376, MEDICAL_REST = 254, UIF_CEILING = 17_712;

export interface TakeHome { tax: number; uif: number; net: number; rate: number }
export function takeHome(p: Pay): TakeHome {
  const deduct = Math.min(p.retirement * 12, p.gross * 12 * RETIRE_SHARE, RETIRE_MAX * R), taxable = Math.max(0, p.gross * 12 - deduct);
  const [from, base, rate] = BRACKETS.findLast(([f]) => taxable > f * R) ?? BRACKETS[0]!;
  const credit = (Math.min(p.people, 2) * MEDICAL_FIRST_TWO + Math.max(0, p.people - 2) * MEDICAL_REST) * 12;
  const tax = Math.round(Math.max(0, base * R + (taxable - from * R) * rate - (REBATE + credit) * R) / 12);
  const uif = p.uif ? Math.round(Math.min(p.gross, UIF_CEILING * R) * 0.01) : 0;
  return { tax, uif, net: Math.max(0, p.gross - tax - uif - p.retirement - p.medical), rate };
}
