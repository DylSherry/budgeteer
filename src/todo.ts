/** Everything that's waiting for an answer, most pressing first. */
import { addDays, dayDiff, leftover, money, rands, setBalance, showDate, staleAccounts } from './lib/budget';
import { astray } from './lib/places';
import { roomLeft, taxYear, usedLife, usedYear, LIFETIME } from './lib/taxfree';
import { makeBackup } from './backup.svelte';
import { app, commit, open, view } from './store.svelte';

export interface Todo { id: string; text: string; icon: string; hot?: boolean; run: () => void }
export function todos(): Todo[] {
  const d = view.d, s = view.sum, out: Todo[] = [];
  if (view.history) return out;
  const plan = () => { app.tab = 'plan'; };
  if (view.isNow) {
    if (!view.waiting && s.plan.income && view.current.start > d.created && (d.paid ?? '') < view.current.start) out.push({ id: 'payday', text: `Did ${rands(s.plan.income)} come in?`, icon: 'wallet', run: () => open({ is: 'payday' }) });
    if (s.unassigned < 0 && s.plan.income) out.push({ id: 'plan', text: `Plan is ${rands(-s.unassigned)} too much`, icon: 'wallet', hot: true, run: plan });
    const over = leftover(d, app.now);
    if (over) out.push({ id: 'left', text: `${rands(over)} from last month`, icon: 'piggy', run: () => open({ is: 'leftover' }) });
    if (d.draft?.length) { const n = d.draft.filter((r) => r.include).length; out.push({ id: 'import', text: n ? `Finish importing ${n}` : 'Finish importing', icon: 'repeat', run: () => open({ is: 'import' }) }); }
    if (view.waiting && !s.plan.income) out.push({ id: 'hand', text: 'Add what you have to live on', icon: 'wallet', run: () => open({ is: 'amount', title: `Money until ${showDate(addDays(view.current.end, 1))}`, hint: "What's in your account right now. Anything you've already spent is already out of it.", value: 0, save: (c) => commit((x) => setBalance(x, view.current, c, app.now)) }) });
    if (s.unassigned > 0 && s.plan.income) out.push({ id: 'plan', text: `${rands(s.unassigned)} left over`, icon: 'wallet', run: () => (view.waiting ? plan() : open({ is: 'flow' })) });
  }
  const off = view.isNow && s.plan.income ? astray(d, app.now) : 0;
  if (off) out.unshift({ id: 'astray', text: `${money(Math.abs(off))} doesn't add up`, icon: 'wallet', hot: true, run: () => open({ is: 'bank' }) });
  if (s.uncategorised) out.push({ id: 'none', text: `${money(s.uncategorised)} with no category`, icon: 'none', run: () => { app.only = null; app.tab = 'spending'; } });
  if (view.isNow && staleAccounts(d, app.now).length) out.push({ id: 'balances', text: 'Check your balances', icon: 'bank', run: () => open({ is: 'balances' }) });
  const y = taxYear(app.now), tf = d.accounts.find((a) => a.type === 'taxfree');
  if (view.isNow && d.taxfree && tf) {
    const go = () => { app.tab = 'accounts'; open({ is: 'account', id: tf.id }); };
    if (usedYear(d, app.now) > y.limit || usedLife(d) > LIFETIME) out.unshift({ id: 'taxover', text: 'Over the tax-free limit', icon: 'shield', hot: true, run: go });
    else if (dayDiff(app.now, y.end) <= 45 && roomLeft(d, app.now) >= 10000) out.push({ id: 'taxfree', text: `${rands(roomLeft(d, app.now))} tax-free until ${showDate(y.end)}`, icon: 'shield', run: go });
  }
  const started = d.txs.length > 0 || Object.values(d.plans).some((x) => Object.values(x.alloc).some((n) => n > 0));
  if (view.isNow && !app.demo && (d.lastBackup ? !!d.backupDue || dayDiff(d.lastBackup, app.now) >= 30 : started)) out.push({ id: 'backup', text: 'Save a backup', icon: 'shield', run: makeBackup });
  return out;
}
