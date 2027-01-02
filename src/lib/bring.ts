/** Puts a budget from a spreadsheet into the plan. */
import { editPlan, hasPot, putInside, uid, type Category, type Data, type Kind, type Period } from './budget';
import type { BudgetLine } from './budgetfile';
import { iconFor } from './statement';

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, ''), taxfree = (s: string) => /tax.?free|tfsa/i.test(s);
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && w !== 'and');
/** The category a line would update, if there already is one. "Gifts and surprises" updates Gifts. */
export function matchFor(d: Data, l: Pick<BudgetLine, 'name'> & { kind?: Kind }): Category | undefined {
  const live = d.categories.filter((c) => !c.archived);
  return live.find((c) => key(c.name) === key(l.name)) ?? (taxfree(l.name) ? live.find((c) => c.kind === 'save' && (taxfree(c.name) || d.accounts.find((a) => a.id === c.accountId)?.type === 'taxfree')) : undefined)
    ?? live.find((c) => !c.parentId && c.kind === l.kind && words(c.name).length > 0 && words(c.name).every((w) => words(l.name).includes(w)));
}
export function bring(d: Data, p: Period, lines: BudgetLine[], income: number | null, replace: boolean) {
  const add = (c: Omit<Category, 'id'>) => { const x = { id: uid(), ...c }; d.categories.push(x); return x; };
  const alloc: Record<string, number> = {}, flow: string[] = [];
  for (const l of lines) {
    let c = matchFor(d, l);
    if (c?.parentId) putInside(d, c.id, null);
    if (!c) {
      const accounts = d.accounts.filter((a) => a.type === 'taxfree');
      c = add({ name: l.name.trim(), icon: l.icon, kind: l.kind, ...(hasPot(l) ? { fund: { target: l.target, start: 0, ...(l.kind === 'yearly' ? { yearly: true } : {}) } } : {}), ...(l.kind === 'save' && taxfree(l.name) && accounts.length === 1 ? { accountId: accounts[0]!.id } : {}) });
    } else if (c.fund && l.target && !c.fund.target) c.fund.target = l.target;
    if (c.kind === 'everyday' && l.keep) c.keep ??= p.start;
    if (l.flow && (c.kind === 'save' || c.kind === 'goal')) flow.push(c.id); else alloc[c.id] = (alloc[c.id] ?? 0) + l.amount;
    if (c.kind === 'everyday') for (const name of l.parts) { const x = matchFor(d, { name }); if (x && x.id !== c.id && x.kind === 'everyday') putInside(d, x.id, c.id); else if (!x) add({ name, icon: iconFor(name) ?? l.icon, kind: 'everyday', parentId: c.id }); }
  }
  editPlan(d, p, (plan) => {
    plan.alloc = replace ? alloc : { ...plan.alloc, ...alloc };
    plan.flow = [...(replace ? [] : (plan.flow ?? []).filter((id) => !flow.includes(id))), ...flow];
    if (income !== null) { plan.income = income; delete plan.pay; }
  });
}
