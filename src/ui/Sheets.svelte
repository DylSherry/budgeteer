<script lang="ts">
  import { Trash2 } from '@lucide/svelte';
  import { editPlan, growth, inPeriod, money, pace, putTx, rands, removeAccount, removeCategory, removeTx, series, setTotal, showDate, takeOut, uid, worth, type AccountType, type Category, type Data } from '../lib/budget';
  import { app, close, commit, open, view, type Sheet as S } from '../store.svelte';
  import { TYPES } from './Accounts.svelte';
  import Icon, { ICONS } from './Icon.svelte';
  import Keypad from './Keypad.svelte';
  import LineChart from './LineChart.svelte';
  import Sheet from './Sheet.svelte';
  import TxRow from './TxRow.svelte';
  import Import from './Import.svelte';
  import Settings from './Settings.svelte';
  import Pay from './Pay.svelte';
  import Passcode from './Passcode.svelte';
  let { s, top }: { s: S; top: boolean } = $props();

  // Each sheet starts from a copy of what it edits.
  // svelte-ignore state_referenced_locally
  const tx = s.is === 'add' ? s.tx : undefined, old = s.is === 'editCategory' ? view.d.categories.find((c) => c.id === s.id) : undefined, oldAcc = s.is === 'editAccount' ? view.d.accounts.find((a) => a.id === s.id) : undefined;
  // svelte-ignore state_referenced_locally
  let amount = $state(tx ? Math.abs(tx.amount) : s.is === 'amount' ? s.value : 0), categoryId = $state<string | null>(tx?.categoryId ?? (s.is === 'add' ? s.categoryId : null) ?? null), date = $state(tx?.date ?? app.now), note = $state(tx?.note ?? '');
  // svelte-ignore state_referenced_locally
  let name = $state(old?.name ?? oldAcc?.name ?? ''), icon = $state(old?.icon ?? 'dot'), kind = $state(old?.kind ?? (s.is === 'editCategory' ? s.kind : undefined) ?? 'everyday'), linked = $state(old?.accountId ?? ''), type = $state<AccountType>(oldAcc?.type ?? 'savings'), entryKind = $state<'balance' | 'in' | 'out'>('balance');
  // svelte-ignore state_referenced_locally
  let income = $state(s.is === 'pay' ? view.sum.plan.income : 0), pay = $state(s.is === 'pay' ? $state.snapshot(view.sum.plan.pay) : undefined);
  const savePay = () => { const n = income, p = $state.snapshot(pay); close(() => commit((d) => editPlan(d, view.period, (x) => { x.income = n; if (p) x.pay = p; else delete x.pay; }))); };
  const cats = $derived([...view.d.categories.filter((c) => !c.archived || c.id === categoryId)].sort((a, b) => rank(a) - rank(b)));
  const rank = (c: Category) => ({ everyday: 0, bill: 1, save: 2 })[c.kind];
  const LOCKS = { everyday: 'Everyday', bill: 'Bill', save: 'Savings' } as const;

  const saveTx = () => { const t = { id: tx?.id ?? uid(), date, amount: tx && tx.amount < 0 ? -amount : amount, categoryId, note: note.trim(), source: tx?.source ?? 'quick', ...(tx?.ref ? { ref: tx.ref } : {}) } as const; close(() => { commit((d) => putTx(d, t)); const l = view.sum.lines.find((x) => x.cat.id === categoryId); toast2(l ? `${l.left < 0 ? `${l.cat.name}: ${money(-l.left)} over` : `${l.cat.name}: ${rands(l.left)} left`}` : 'Saved'); }); };
  const toast2 = (text: string) => { app.toast = { text }; setTimeout(() => { if (app.toast?.text === text) app.toast = null; }, 3000); };
  function saveCategory() {
    const c: Category = { id: old?.id ?? uid(), name: name.trim(), icon, kind, ...(kind === 'save' && linked ? { accountId: linked } : {}) };
    close(() => commit((d) => { const i = d.categories.findIndex((x) => x.id === c.id); if (i < 0) d.categories.push(c); else d.categories[i] = c; }));
  }
  const saveAccount = () => { const a = { id: oldAcc?.id ?? uid(), name: name.trim(), type }, start = amount; close(() => commit((d) => { const have = d.accounts.find((x) => x.id === a.id); if (have) Object.assign(have, a); else d.accounts.push({ ...a, entries: [{ id: uid(), date: app.now, kind: 'balance', amount: start }] }); })); };
  const drop = (note: string, run: (d: Data) => void, levels = 1) => { if (levels > 1) history.go(1 - levels); close(() => commit(run, note)); };
</script>

{#snippet icons()}<div class="icons" role="group" aria-label="Icon">{#each Object.keys(ICONS).filter((k) => k !== 'none') as k (k)}<button type="button" aria-label={k} aria-pressed={icon === k} onclick={() => { icon = k; }}><Icon name={k} size={21} /></button>{/each}</div>{/snippet}

{#if s.is === 'add'}
  <Sheet title={tx ? 'Edit' : 'Add spending'} {top}>
    <Keypad bind:value={amount} />
    {#if tx?.source !== 'back'}<div class="chips cats" role="group" aria-label="Category">{#each cats as c (c.id)}<button class="chip" aria-pressed={categoryId === c.id} onclick={() => { categoryId = categoryId === c.id ? null : c.id; }}><Icon name={c.icon} size={17} />{c.name}</button>{/each}</div>{/if}
    <div class="two"><input class="input" placeholder="Note" aria-label="Note" maxlength="80" bind:value={note} /><input class="input" type="date" aria-label="Date" max={app.now} bind:value={date} required /></div>
    <button class="btn" disabled={!amount || !date} onclick={saveTx}>Save</button>
    {#if tx}<button class="btn bad" onclick={() => drop('Deleted', (d) => removeTx(d, tx.id))}><Trash2 size={18} /> Delete</button>{/if}
  </Sheet>
{:else if s.is === 'amount'}
  <Sheet title={s.title} {top}>{#if s.hint}<p class="soft center">{s.hint}</p>{/if}<Keypad bind:value={amount} /><button class="btn" onclick={() => { const c = amount; close(() => s.save(c)); }}>Save</button></Sheet>
{:else if s.is === 'pay'}<Sheet title="Monthly pay" {top}><Pay bind:income bind:pay /><button class="btn" disabled={!income} onclick={savePay}>Save</button></Sheet>
{:else if s.is === 'category'}
  {@const l = view.sum.lines.find((x) => x.cat.id === s.id)}
  {#if l}{@const list = view.d.txs.filter((t) => t.categoryId === s.id && inPeriod(t, view.period)).sort((a, b) => (a.date < b.date ? 1 : -1))}
    <Sheet title={l.cat.name} {top}>
      <p class="big" class:bad={pace(l, view.sum, view.period) === 'over'}>{l.left < 0 ? `${money(-l.left)} over` : `${rands(l.left)} left`}</p><p class="soft">{money(l.spent)} of {money(l.alloc)}</p>
      <div class="two" style:margin="16px 0"><button class="btn" onclick={() => open({ is: 'add', categoryId: s.id })}>Add</button><button class="btn quiet" onclick={() => open({ is: 'amount', title: `Total for ${l.cat.name}`, hint: 'Everything spent on this so far this month.', value: Math.max(0, l.spent), save: (c) => commit((d) => setTotal(d, s.id, view.period, c, app.now)) })}>Set total</button></div>
      <div class="list flat">{#each list as t (t.id)}<TxRow {t} sub={showDate(t.date, { weekday: 'short', day: 'numeric', month: 'short' })} />{:else}<p class="empty">Nothing here yet this month.</p>{/each}</div>
      {#if !l.cat.archived}<button class="btn bad plain" onclick={() => open({ is: 'editCategory', id: s.id })}>Edit category</button>{/if}
    </Sheet>{/if}
{:else if s.is === 'editCategory'}
  <Sheet title={old ? 'Edit category' : 'New category'} {top}>
    <div class="seg" role="group" aria-label="Kind">{#each Object.entries(LOCKS) as [k, t] (k)}<button aria-pressed={kind === k} onclick={() => { kind = k as typeof kind; }}>{t}</button>{/each}</div>
    <label class="field"><span>Name</span><input bind:value={name} maxlength="40" autocomplete="off" /></label>
    {#if kind === 'save'}<label class="field"><span>Goes into</span><select bind:value={linked}><option value="">No linked account</option>{#each view.d.accounts as a (a.id)}<option value={a.id}>{a.name}</option>{/each}</select><small>Ticking it off also adds the money to this account.</small></label>{/if}
    {@render icons()}
    <button class="btn" disabled={!name.trim()} onclick={saveCategory}>Save</button>
    {#if old}<button class="btn bad" onclick={() => drop(`${old.name} removed`, (d) => removeCategory(d, old.id, view.period), app.sheets.length)}><Trash2 size={18} /> Remove category</button>{/if}
  </Sheet>
{:else if s.is === 'account'}
  {@const a = view.d.accounts.find((x) => x.id === s.id)}
  {#if a}{@const pts = series(a)}{@const g = growth(a)}{@const pot = view.d.categories.find((c) => c.accountId === a.id && !c.archived)}
    <Sheet title={a.name} {top}>
      <p class="big">{money(worth(a))}</p>
      {#if g !== null}<p class="soft"><b class:bad={g < 0} class:good={g >= 0}>{g < 0 ? '' : '+'}{money(g)}</b> growth, not counting money you moved in or out</p>{/if}
      {#if pts.length > 1}<div style:margin-top="18px"><LineChart points={pts} /></div>{/if}
      {#if pot}<div class="two" style:margin="18px 0 10px"><button class="btn" onclick={() => open({ is: 'amount', title: 'Put money in', hint: `Counts towards ${pot.name} in this month's plan.`, value: 0, save: (c) => { if (c) commit((d) => putTx(d, { id: uid(), date: app.now, amount: c, categoryId: pot.id, note: '', source: 'quick' }), `${money(c)} put in`); } })}>Put in</button><button class="btn" onclick={() => open({ is: 'amount', title: 'Take money out', hint: `Adds to what's left for everyday spending.`, value: 0, save: (c) => { if (c) commit((d) => takeOut(d, pot.id, c, app.now), `${money(c)} back in your everyday money`); } })}>Take out</button></div>{/if}
      <button class="btn" class:quiet={!!pot} style:margin="0 0 18px" onclick={() => open({ is: 'entry', accountId: a.id })}>Update balance</button>
      <div class="list flat">{#each [...a.entries].map((e, i) => ({ e, i })).sort((x, y) => (x.e.date < y.e.date ? 1 : x.e.date > y.e.date ? -1 : y.i - x.i)).slice(0, 60) as { e } (e.id)}<div class="row line"><span class="mid"><b>{e.kind === 'balance' ? 'Balance' : e.amount < 0 ? 'Money out' : 'Money in'}</b><small>{showDate(e.date, { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><span class="num">{money(Math.abs(e.amount))}</span>{#if !e.txId && a.entries.length > 1}<button class="icon-btn" aria-label="Delete this entry" onclick={() => commit((d) => { const x = d.accounts.find((q) => q.id === a.id)!; x.entries = x.entries.filter((q) => q.id !== e.id); }, 'Entry deleted')}><Trash2 size={18} /></button>{:else}<span class="gap"></span>{/if}</div>{/each}</div>
      <button class="btn bad plain" onclick={() => open({ is: 'editAccount', id: a.id })}>Edit account</button>
    </Sheet>{/if}
{:else if s.is === 'entry'}
  <Sheet title="Update balance" {top}>
    <div class="seg" role="group" aria-label="What changed">{#each [['balance', 'New balance'], ['in', 'Deposit'], ['out', 'Withdrawal']] as [k, t] (k)}<button aria-pressed={entryKind === k} onclick={() => { entryKind = k as typeof entryKind; }}>{t}</button>{/each}</div>
    <p class="soft center">{entryKind === 'balance' ? 'What your bank or investment app shows now.' : "For money that isn't part of your budget."}</p><Keypad bind:value={amount} />
    <label class="field"><span class="vh">Date</span><input type="date" max={app.now} bind:value={date} /></label>
    <button class="btn" disabled={(!amount && entryKind !== 'balance') || !date} onclick={() => { const e = { id: uid(), date, kind: entryKind === 'balance' ? 'balance' as const : 'in' as const, amount: entryKind === 'out' ? -amount : amount }; close(() => commit((d) => { d.accounts.find((a) => a.id === s.accountId)!.entries.push(e); })); }}>Save</button>
  </Sheet>
{:else if s.is === 'editAccount'}
  <Sheet title={oldAcc ? 'Edit account' : 'New account'} {top}>
    <label class="field"><span>Name</span><input bind:value={name} maxlength="40" autocomplete="off" /><small>A nickname is enough. Leave out account numbers.</small></label>
    <div class="chips" role="group" aria-label="Type" style:margin-bottom="18px">{#each Object.entries(TYPES) as [k, [t, i]] (k)}<button class="chip" aria-pressed={type === k} onclick={() => { type = k as AccountType; }}><Icon name={i} size={17} />{t}</button>{/each}</div>
    {#if !oldAcc}<p class="center soft">What's in it now</p><Keypad bind:value={amount} label="Balance" />{/if}
    <button class="btn" disabled={!name.trim()} onclick={saveAccount}>Save</button>
    {#if oldAcc}<button class="btn bad" onclick={() => drop(`${oldAcc.name} removed`, (d) => removeAccount(d, oldAcc.id), app.sheets.length)}><Trash2 size={18} /> Remove account</button>{/if}
  </Sheet>
{:else if s.is === 'confirm'}
  <Sheet title={s.title} {top}><p style:margin-bottom="20px">{s.body}</p><button class="btn" class:danger={s.danger} onclick={() => close(s.run)}>{s.action}</button><button class="btn quiet" style:margin-top="10px" onclick={() => close()}>Cancel</button></Sheet>
{:else if s.is === 'import'}<Sheet title="Import a statement" {top} full><Import /></Sheet>
{:else if s.is === 'settings'}<Sheet title="Settings" {top} full><Settings /></Sheet>
{:else if s.is === 'passcode'}<Sheet title="Change passcode" {top}><Passcode /></Sheet>{/if}
<style>
  .cats { max-height: 148px; overflow-y: auto; margin: 0 -4px 14px; padding: 2px 4px; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; } .center { text-align: center; margin-bottom: 8px; } .big { font-size: 38px; font-weight: 670; letter-spacing: -.03em; line-height: 1.15; } .flat { margin: 0 -14px; background: none; } .good { color: var(--everyday); } .plain { color: var(--brand); } .danger { background: var(--bad); color: var(--card); }
  .icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 6px; margin-bottom: 20px; } .icons button { height: 46px; display: grid; place-items: center; border-radius: 12px; color: var(--soft); } .icons [aria-pressed=true] { background: var(--brand); color: var(--on-brand); } .line::before { left: 14px !important; } .line { padding-right: 4px; } .gap { width: 44px; }
</style>
