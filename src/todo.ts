/** Everything that's waiting for an answer, most pressing first. */
import { dayDiff, leftover, money, rands, staleAccounts } from './lib/budget';
import { makeBackup } from './backup.svelte';
import { app, open, view } from './store.svelte';

export interface Todo { id: string; text: string; icon: string; hot?: boolean; run: () => void }
export function todos(): Todo[] {
  const d = view.d, s = view.sum, out: Todo[] = [];
  if (view.history) return out;
  const plan = () => { app.tab = 'plan'; };
  if (view.isNow) {
    if (s.unassigned < 0 && s.plan.income) out.push({ id: 'plan', text: `Plan is ${rands(-s.unassigned)} too much`, icon: 'wallet', hot: true, run: plan });
    const over = leftover(d, app.now);
    if (over) out.push({ id: 'left', text: `${rands(over)} from last month`, icon: 'piggy', run: () => open({ is: 'leftover' }) });
    if (d.draft?.length) { const n = d.draft.filter((r) => r.include).length; out.push({ id: 'import', text: n ? `Finish importing ${n}` : 'Finish importing', icon: 'repeat', run: () => open({ is: 'import' }) }); }
    if (view.waiting && !s.plan.income) out.push({ id: 'hand', text: 'Add what you have to live on', icon: 'wallet', run: plan });
    if (s.unassigned > 0 && s.plan.income) out.push({ id: 'plan', text: `${rands(s.unassigned)} unplanned`, icon: 'wallet', run: plan });
  }
  if (s.uncategorised) out.push({ id: 'none', text: `${money(s.uncategorised)} with no category`, icon: 'none', run: () => { app.only = null; app.tab = 'spending'; } });
  if (view.isNow && staleAccounts(d, app.now).length) out.push({ id: 'balances', text: 'Check your balances', icon: 'bank', run: () => open({ is: 'balances' }) });
  const started = d.txs.length > 0 || Object.values(d.plans).some((x) => Object.values(x.alloc).some((n) => n > 0));
  if (view.isNow && !app.demo && (d.lastBackup ? !!d.backupDue || dayDiff(d.lastBackup, app.now) >= 30 : started)) out.push({ id: 'backup', text: 'Save a backup', icon: 'shield', run: makeBackup });
  return out;
}
