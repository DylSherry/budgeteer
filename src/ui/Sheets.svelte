<script lang="ts">
  import { untrack } from 'svelte';
  import { slide } from 'svelte/transition';
  import { ArrowUp, Check, ChevronDown, ChevronRight, Plus, Trash2, X } from '@lucide/svelte';
  import { addDays, compare, confirmPay, counts, dueOn, editPlan, growth, hasPot, inPeriod, inPot, isWaiting, leftover, lineOf, money, monthlyNeed, movedBy, moveTo, pace, partsOf, payFrom, periodAt, planFor, putInside, putTx, rands, removeAccount, removeCategory, removeTx, rootOf, series, setTotal, settle, showDate, takeOut, toggleDone, uid, worth, type AccountType, type Category, type Data } from '../lib/budget';
  import { forecast } from '../lib/forecast';
  import { fillMonthly, setUsed, taxYear, usedLife, usedYear } from '../lib/taxfree';
  import { places, setPlace, whereIs, type Step } from '../lib/places';
  import { iconFor } from '../lib/statement';
  import { todos } from '../todo';
  import { app, cheer, close, commit, keep, open, preview, say, view, type Sheet as S } from '../store.svelte';
  import { TYPES } from './Accounts.svelte';
  import Icon, { hue, ICONS } from './Icon.svelte';
  import Keypad from './Keypad.svelte';
  import LineChart from './LineChart.svelte';
  import Sheet from './Sheet.svelte';
  import TxRow from './TxRow.svelte';
  import Import from './Import.svelte';
  import Settings from './Settings.svelte';
  import MoneyField from './MoneyField.svelte';
  import When from './When.svelte';
  import Bring from './Bring.svelte';
  import Bank from './Bank.svelte';
  import Changes from './Changes.svelte';
  import PotList from './PotList.svelte';
  import Steps from './Steps.svelte';
  import TaxFree from './TaxFree.svelte';
  import Pay from './Pay.svelte';
  import Passcode from './Passcode.svelte';
  let { s, top }: { s: S; top: boolean } = $props();

  // Each sheet starts from a copy of what it edits.
  // svelte-ignore state_referenced_locally
  const tx = s.is === 'add' ? s.tx : undefined, old = s.is === 'editCategory' ? view.d.categories.find((c) => c.id === s.id) : undefined, oldAcc = s.is === 'editAccount' ? view.d.accounts.find((a) => a.id === s.id) : undefined;
  const typed = s.is === 'add' && !s.tx && app.data?.typing?.on === app.now ? $state.snapshot(app.data.typing) : undefined;
  // svelte-ignore state_referenced_locally
  let amount = $state(tx ? Math.abs(tx.amount) : s.is === 'amount' ? s.value : typed?.amount ?? 0), categoryId = $state<string | null>(tx?.categoryId ?? (s.is === 'add' ? s.categoryId : null) ?? typed?.categoryId ?? null), date = $state(tx?.date ?? (s.is === 'add' ? s.date : undefined) ?? typed?.date ?? app.now), note = $state(tx?.note ?? typed?.note ?? '');
  // svelte-ignore state_referenced_locally
  let name = $state(old?.name ?? oldAcc?.name ?? ''), icon = $state(old?.icon ?? 'dot'), kind = $state(old?.kind ?? (s.is === 'editCategory' ? s.kind : undefined) ?? 'everyday'), linked = $state(old?.accountId ?? ''), day = $state(old?.day ?? 0), type = $state<AccountType>(oldAcc?.type ?? 'savings'), outward = $state(false), inBudget = $state(true);
  // svelte-ignore state_referenced_locally
  let income = $state(s.is === 'pay' ? view.sum.plan.income : 0), pay = $state(s.is === 'pay' ? $state.snapshot(view.sum.plan.pay) : undefined);
  const savePay = () => { const n = income, p = $state.snapshot(pay); close(() => commit((d) => editPlan(d, view.period, (x) => { x.income = n; if (p) x.pay = p; else delete x.pay; if (d.got) delete d.got[view.period.start]; }))); };
  const cats = $derived([...view.d.categories.filter((c) => !c.archived || c.id === categoryId)].sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || rank(a) - rank(b)));
  /** How often each category was used lately, so the usual ones come first. */
  const uses = $derived.by(() => { const m = new Map<string, number>(), from = addDays(app.now, -60); for (const t of app.data?.txs ?? []) if (t.categoryId && t.date >= from && (t.source === 'quick' || t.source === 'import')) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + 1); return m; });
  const rank = (c: Category) => ({ everyday: 0, bill: 1, yearly: 2, goal: 3, save: 4 })[c.kind];
  // The type is already known when it's added from its own place in Plan.
  const known = s.is === 'editCategory' && !!s.kind;
  const TITLES = { everyday: 'New category', bill: 'New bill', yearly: 'New yearly expense', goal: 'New saving', save: 'New saving' } as const;
  // The day and a note are only there when they're needed, so the categories have the room.
  let dated = $state(date !== app.now), noted = $state(!!note), how = $state(false);
  const dayName = $derived(date === app.now ? 'Today' : showDate(date || app.now));
  let iconOpen = $state(false), ownIcon = !!old;
  /** Follows the name until an icon is picked by hand. */
  const named = () => { if (!ownIcon) icon = iconFor(name) ?? (kind === 'save' ? 'piggy' : 'dot'); };
  let bump = $state(0);
  const LOCKS = { everyday: 'Everyday', bill: 'Bill', yearly: 'Yearly', goal: 'Saving' } as const;

  const ABOUT = { everyday: 'Spending that changes, like groceries or haircuts.', bill: 'About the same every month, like rent or medical aid.', yearly: "Paid once a year, like a membership or licence. You put a bit away each month so it's ready.", goal: 'Money you put away, with or without a target.', save: 'Money you put away in this account.' } as const;
  // svelte-ignore state_referenced_locally
  const yearly = $derived(kind === 'yearly');
  // svelte-ignore state_referenced_locally
  let target = $state(old?.fund?.target ?? 0), by = $state(old?.fund?.by ?? ''), start = $state(old?.fund?.start ?? 0);
  const fund = $derived(hasPot({ kind }) ? { target, start, ...(by ? { by } : {}), ...(yearly ? { yearly } : {}) } : undefined);
  /** Goals are paid from salary, so before the first pay they go into the plan that starts with it. */
  const planned = $derived(app.data && isWaiting(app.data, app.now) && view.isNow ? periodAt(app.data, addDays(view.current.end, 1)) : app.data ? view.period : null);
  const need = $derived(fund && planned && fund.target ? monthlyNeed(view.d, { id: old?.id ?? '', name, icon, kind, fund }, planned) : null);
  // svelte-ignore state_referenced_locally
  let inside = $state(old?.parentId ?? (s.is === 'editCategory' ? s.parentId : undefined) ?? ''), limit = $state(old?.limit ?? 0), keeps = $state(!!old?.keep), flowIn = $state(!!old && !!planned && !!planFor(view.d, planned).flow?.includes(old.id));
  /** The plan the monthly amount goes into. Before a first pay, only everyday money is planned for now. */
  const goesIn = $derived(kind === 'everyday' && app.data ? view.period : planned);
  // svelte-ignore state_referenced_locally
  const was = old && goesIn ? planFor(view.d, goesIn).alloc[old.id] ?? 0 : 0;
  let per = $state(was), more = $state(s.is === 'editCategory' && (!!s.more || s.kind === 'yearly' || !!old?.fund?.target));
  const hosts = $derived(s.is === 'editCategory' && !(old && partsOf(view.d, old.id).length) ? view.d.categories.filter((c) => c.kind === 'everyday' && !c.archived && !c.parentId && c.id !== old?.id) : []);
  // What's typed is kept until it's saved, so closing the panel or locking doesn't lose it.
  let kept = false;
  $effect(() => {
    if (s.is !== 'add' || tx) return;
    const now = amount || note.trim() ? { on: app.now, amount, categoryId, note, date } : undefined;
    untrack(() => { if (!kept && app.data && JSON.stringify(now) !== JSON.stringify(app.data.typing)) keep((d) => { if (now) d.typing = now; else delete d.typing; }); });
  });
  const saveTx = () => { kept = true; if (app.data && !tx) delete app.data.typing; const goal = hasPot(view.d.categories.find((c) => c.id === categoryId)); const t = { id: tx?.id ?? uid(), date, amount: tx && tx.amount < 0 ? -amount : amount, categoryId, note: note.trim(), source: goal ? (tx?.source === 'tick' || tx?.source === 'put' ? tx.source : 'use') : tx?.source === 'use' || tx?.source === 'put' ? 'quick' : tx?.source ?? 'quick', ...(tx?.ref ? { ref: tx.ref } : {}), ...(askCounts ? { counts: counting } : {}) } as const; close(() => { let short = 0; commit((d) => { if (t.source === 'use') short = payFrom(d, t); else putTx(d, t); }, 'Saved'); if (!categoryId) { say('No category', { label: 'Choose', run: () => { const x = view.d.txs.find((q) => q.id === t.id); if (x) open({ is: 'add', tx: x }); } }); return; } if (goal) { const c = view.d.categories.find((x) => x.id === categoryId)!; say(short ? `${money(short)} of it wasn't in the pot` : `${c.name}: ${rands(inPot(view.d, c))} left in the pot`); return; } const p = periodAt(view.d, t.date), l = p.start === view.period.start && !view.history && counts(view.d, p, t) ? view.sum.lines.find((x) => x.cat.id === rootOf(view.d, categoryId)?.id) : undefined; say(l ? `${l.left < 0 ? `${l.cat.name}: ${money(-l.left)} over` : `${l.cat.name}: ${rands(l.left)} left`}` : 'Saved'); }); };
  /** Spending added from an earlier month belongs in that month. */
  const addOn = $derived(app.data && !view.isNow ? { date: view.period.end } : {});
  /** With an amount in, picking a category is the last step. When editing, only for spending that had none. */
  const pickCat = (id: string) => { if (amount && date && (!tx || tx.categoryId === null)) { categoryId = id; saveTx(); } else categoryId = categoryId === id ? null : id; };
  let at = $state(s.is === 'alloc' ? s.id : '');
  const row = $derived(app.data && s.is === 'alloc' ? view.sum.lines.find((l) => l.cat.id === at) : undefined), autos = $derived(app.data && s.is === 'alloc' ? view.sum.lines.filter((l) => l.auto) : []), fill = $derived(row && app.data && view.d.taxfree && view.d.accounts.find((a) => a.id === row.cat.accountId)?.type === 'taxfree' ? fillMonthly(view.d, view.period) : 0), after = $derived(s.is === 'alloc' ? s.order[s.order.indexOf(at) + 1] : undefined);
  const allocEffect = $derived(s.is === 'alloc' && row && app.data && amount !== row.alloc ? preview((d) => editPlan(d, view.period, (x) => { x.alloc[at] = Math.max(0, amount - movedBy(d, view.period, at)); }), at) : '');
  // svelte-ignore state_referenced_locally
  if (row) amount = row.alloc;
  const saveRow = () => { const id = at, c = amount; if (c !== row?.alloc) commit((d) => editPlan(d, view.period, (p) => { p.alloc[id] = Math.max(0, c - movedBy(d, view.period, id)); })); };
  function nextRow() { saveRow(); at = after!; amount = view.sum.lines.find((l) => l.cat.id === at)?.alloc ?? 0; }
  // svelte-ignore state_referenced_locally
  const spare = s.is === 'leftover' ? view.sum.carried || leftover(view.d, app.now) : 0;
  // Ending a month under budget is worth a moment, the first time it's seen.
  // svelte-ignore state_referenced_locally
  if (s.is === 'leftover' && !view.sum.carried) setTimeout(cheer, 250);
  const useSpare = (to: Parameters<typeof settle>[3], note: string) => { const n = spare; close(() => commit((d) => settle(d, app.now, n, to), note)); };
  /** Money that lands in a tax-free account is counted there, so it isn't a pot. */
  const kindNow = $derived(kind === 'goal' && !old && !target && !start && view.d?.accounts.find((a) => a.id === linked)?.type === 'taxfree' ? 'save' as const : kind);
  const shape = $derived<Category>({ id: old?.id ?? 'new', name: name.trim(), icon, kind: kindNow, ...((kind === 'save' || hasPot({ kind })) && linked ? { accountId: linked } : {}), ...(fund && kindNow !== 'save' ? { fund: { ...fund, ...(old?.fund?.startIn ? { startIn: old.fund.startIn } : {}) } } : {}), ...(kind === 'bill' && day ? { day } : {}), ...(old?.fast && kind === 'save' ? { fast: true } : {}), ...(old?.rate !== undefined && kind === 'goal' ? { rate: old.rate } : {}), ...(kind === 'everyday' && !inside && keeps ? { keep: old?.keep ?? (planned?.start ?? view.period.start) } : {}), ...(kind === 'everyday' && old?.parentId ? { parentId: old.parentId } : {}), ...(kind === 'everyday' && inside && limit ? { limit } : {}) });
  /** A target with a date sets the amount, unless one was typed. */
  const monthly = $derived(need !== null && per === was && (old?.fund?.target !== fund?.target || old?.fund?.by !== fund?.by || old?.fund?.start !== fund?.start) ? need : per);
  function applyCategory(d: Data, c: Category) {
    const i = d.categories.findIndex((x) => x.id === c.id), host = kind === 'everyday' ? inside : '', pour = flowIn && (c.kind === 'save' || c.kind === 'goal'), into = goesIn;
    if (i < 0) d.categories.push(c); else d.categories[i] = c;
    if (host !== (c.parentId ?? '')) { putInside(d, c.id, host || null); if (host && limit) d.categories.find((x) => x.id === c.id)!.limit = limit; }
    if (into && !host && (pour !== !!planFor(d, into).flow?.includes(c.id) || (!pour && monthly !== was))) editPlan(d, into, (p) => { p.flow = (p.flow ?? []).filter((x) => x !== c.id); if (pour) { p.flow.push(c.id); delete p.alloc[c.id]; } else p.alloc[c.id] = monthly; });
  }
  const formEffect = $derived(s.is === 'editCategory' && app.data && goesIn && (monthly !== was || (!!old && flowIn !== !!planFor(view.d, goesIn).flow?.includes(old.id))) ? preview((d) => applyCategory(d, $state.snapshot(shape) as Category), old?.id ?? 'new', false, goesIn) : '');
  const goneEffect = $derived(s.is === 'editCategory' && old && app.data ? preview((d) => removeCategory(d, old.id, view.period), undefined, false, planned && was && kind !== 'everyday' ? planned : view.period) : '');
  let placeTo = $state(s.is === 'place' ? view.d.categories.find((c) => c.id === s.id)?.accountId ?? '' : ''), placeAll = $state(false);
  function saveCategory() {
    const c = { ...$state.snapshot(shape), id: old?.id ?? uid() } as Category, made = s.is === 'editCategory' ? s.made : undefined;
    close(() => { commit((d) => applyCategory(d, c), old ? `${c.name} saved` : `${c.name} added`); made?.(c.id); });
  }
  // Whatever isn't planned goes down this list.
  const line = $derived(s.is === 'flow' && app.data ? view.sum.lines.filter((l) => l.auto).sort((a, b) => (view.sum.plan.flow ?? []).indexOf(a.cat.id) - (view.sum.plan.flow ?? []).indexOf(b.cat.id)) : []), others = $derived(s.is === 'flow' && app.data ? view.sum.lines.filter((l) => !l.auto && !l.cat.archived && (l.cat.kind === 'save' || l.cat.kind === 'goal')) : []);
  const isTaxFree = (c: Category) => view.d.accounts.find((a) => a.id === c.accountId)?.type === 'taxfree';
  const reflow = (change: (ids: string[]) => string[], drop?: string) => commit((d) => editPlan(d, view.period, (p) => { p.flow = change(line.map((l) => l.cat.id)); if (drop) delete p.alloc[drop]; }));
  // Payday: what came in against what was planned.
  // svelte-ignore state_referenced_locally
  const usual = s.is === 'payday' ? view.sum.plan.income : 0;
  // svelte-ignore state_referenced_locally
  if (s.is === 'payday') amount = usual;
  const incomeNow = $derived(s.is === 'pay' ? { income, pay } : null), payEffect = $derived(incomeNow && app.data && income ? preview((d) => editPlan(d, view.period, (x) => { x.income = incomeNow.income; })) : '');
  const paidEffect = $derived(s.is === 'payday' && app.data && amount && amount !== usual ? preview((d) => confirmPay(d, view.current, amount, false), undefined, true, view.current) : '');
  const paidIn = (always: boolean) => { const c = amount, p = view.current; close(() => commit((d) => confirmPay(d, p, c, always), c === usual ? 'Pay checked' : always ? `Your pay is now ${money(c)}` : `${money(c)} for this month`)); };
  const short = $derived(s.is === 'cover' && app.data ? Math.max(0, -(lineOf(view.sum, s.id)?.left ?? 0)) : 0);
  /** Everyday money first, then savings that haven't been moved yet. Only the last one that fills itself gives, since that's where the money would come from. */
  const sources = $derived.by(() => { if (s.is !== 'cover' || !app.data) return []; const id = s.id, last = [...view.sum.lines].filter((l) => l.auto && l.left > 0).sort((a, b) => (view.sum.plan.flow ?? []).indexOf(b.cat.id) - (view.sum.plan.flow ?? []).indexOf(a.cat.id))[0]; return view.sum.lines.filter((l) => l.cat.id !== id && l.left > 0 && !l.cat.archived && (l.auto ? l === last : l.cat.kind === 'everyday' || l.cat.kind === 'save' || l.cat.kind === 'goal')).sort((a, b) => +(a.cat.kind !== 'everyday') - +(b.cat.kind !== 'everyday') || b.left - a.left).map((l) => ({ id: l.cat.id as string | null, name: l.cat.name, icon: l.cat.icon, left: Math.min(l.left, l.alloc) })).concat(view.sum.unassigned > 0 ? [{ id: null, name: 'Unplanned money', icon: 'wallet', left: view.sum.unassigned }] : []).filter((x) => x.left > 0); });
  const coverFrom = (from: string | null, has: number) => { if (s.is !== 'cover') return; const to = s.id, n = Math.min(short, has), all = n === short, run = () => commit((d) => moveTo(d, view.period, to, from, n), `${money(n)} moved`); if (all) close(run); else run(); };
  // svelte-ignore state_referenced_locally
  let yearIn = $state(s.is === 'taxfree' ? usedYear(view.d, app.now) : 0), lifeIn = $state(s.is === 'taxfree' ? usedLife(view.d) : 0);
  /** Records what an account shows on a day, instead of an earlier reading from that day. */
  const read = (d: Data, id: string, c: number, on: string) => { const a = d.accounts.find((x) => x.id === id)!; a.entries = a.entries.filter((e) => e.kind !== 'balance' || e.date !== on); a.entries.push({ id: uid(), date: on, kind: 'balance', amount: c }); };
  const linkedPot = $derived(s.is === 'move' && app.data ? view.d.categories.find((c) => c.accountId === s.accountId && !c.archived && c.kind === 'save') : undefined);
  function moveMoney() {
    if (s.is !== 'move') return;
    const id = s.accountId, c = amount, on = date, out = outward, pot = inBudget ? linkedPot : undefined, name = view.d.accounts.find((a) => a.id === id)!.name;
    close(() => commit((d) => {
      if (pot && out) takeOut(d, pot.id, c, on); else if (pot) putTx(d, { id: uid(), date: on, amount: c, categoryId: pot.id, note: '', source: 'quick' });
      else d.accounts.find((a) => a.id === id)!.entries.push({ id: uid(), date: on, kind: 'in', amount: out ? -c : c });
    }, `${money(c)} ${out ? 'out of' : 'into'} ${name}`));
  }
  // Goes through every account in turn. One that hasn't changed is still marked as checked.
  const order = s.is === 'balances' ? view.d.accounts.map((a) => a.id) : [];
  let turnAt = $state(0);
  const turn = $derived(s.is === 'balances' && app.data ? view.d.accounts.find((a) => a.id === order[turnAt]) : undefined);
  // svelte-ignore state_referenced_locally
  if (turn) amount = worth(turn);
  // svelte-ignore state_referenced_locally
  if (s.is === 'entry') { const a = view.d.accounts.find((x) => x.id === s.accountId); if (a) amount = worth(a); }
  function nextBalance() { const a = turn!, c = amount; if (a.entries.length || c) commit((d) => read(d, a.id, c, app.now)); if (turnAt < order.length - 1) { turnAt++; amount = worth(turn!); } else close(() => say('Balances up to date')); }
  const saveAccount = () => { const a = { id: oldAcc?.id ?? uid(), name: name.trim(), type }, start = amount; close(() => commit((d) => { const have = d.accounts.find((x) => x.id === a.id); if (have) Object.assign(have, a); else d.accounts.push({ ...a, entries: [{ id: uid(), date: app.now, kind: 'balance', amount: start }] }); })); };
  // Only spending in the stretch that began with a typed balance can already be out of it.
  const askCounts = $derived(!!app.data && s.is === 'add' && isWaiting(app.data, app.now) && !!date && periodAt(app.data, date).start === view.current.start);
  // svelte-ignore state_referenced_locally
  let counting = $state(tx && app.data ? counts(app.data, periodAt(app.data, tx.date), tx) : true);
  const drop = (note: string, run: (d: Data) => void, levels = 1) => { if (levels > 1) history.go(1 - levels); close(() => commit(run, note)); };
</script>

{#snippet icons()}<button type="button" class="iconpick" aria-expanded={iconOpen} onclick={() => { iconOpen = !iconOpen; }}><span class="ico" style:--k={hue(icon)}><Icon name={icon} /></span><b>Icon</b><i class:up={iconOpen}><ChevronDown size={18} /></i></button>{#if iconOpen}<div class="icons" role="group" aria-label="Icon" transition:slide={{ duration: 240 }}>{#each Object.keys(ICONS).filter((k) => k !== 'none') as k (k)}<button type="button" aria-label={k} aria-pressed={icon === k} onclick={() => { icon = k; ownIcon = true; iconOpen = false; }}><Icon name={k} size={21} /></button>{/each}</div>{/if}{/snippet}

{#snippet facts(c: Category, auto: boolean, alloc: number)}{@const a = view.d.accounts.find((x) => x.id === c.accountId)}
  <div class="list picks facts">
    {#if !(view.waiting && c.kind !== 'everyday')}<button class="row" onclick={() => open(auto ? { is: 'flow' } : { is: 'alloc', id: c.id, order: [c.id] })}><span class="mid">A month</span><span class="num">{money(alloc)}</span><ChevronRight size={18} /></button>{/if}
    {#if c.kind === 'save' || hasPot(c)}<button class="row" onclick={() => open({ is: 'place', id: c.id })}><span class="mid">Kept in</span><span class="num">{a?.name ?? 'My bank account'}</span><ChevronRight size={18} /></button>{/if}
    <button class="row" onclick={() => open({ is: 'editCategory', id: c.id })}><span class="mid">Edit</span><ChevronRight size={18} /></button>
  </div>{/snippet}

{#if s.is === 'add'}
  <Sheet title={tx ? 'Edit' : 'Add spending'} {top}>
    <Keypad bind:value={amount} />
    {#if dated}<When bind:value={date} />{/if}
    {#if noted}<input class="input note" placeholder="Note" aria-label="Note" maxlength="80" bind:value={note} />{/if}
    {#if !dated || !noted}<div class="small">{#if !dated}<button onclick={() => { dated = true; }}>{dayName}</button>{/if}{#if !noted}<button onclick={() => { noted = true; }}>Add a note</button>{/if}</div>{/if}
    {#if askCounts}<label class="chk"><input type="checkbox" checked={!counting} onchange={(e) => { counting = !e.currentTarget.checked; }} /> I'd already spent this when I entered my balance</label>{/if}
    {#if tx?.source !== 'back'}<div class="chips cats" role="group" aria-label="Category">{#each cats as c (c.id)}<button class="chip" aria-pressed={categoryId === c.id} onclick={() => pickCat(c.id)}><Icon name={c.icon} size={17} />{c.name}</button>{/each}<button class="chip new" onclick={() => open({ is: 'editCategory', made: (id) => { categoryId = id; } })}><Plus size={17} />New</button></div>{/if}
    <button class="btn" class:quiet={!categoryId} disabled={!amount || !date} onclick={saveTx}>{categoryId || tx ? 'Save' : 'Save without a category'}</button>
    {#if tx}<button class="btn bad" onclick={() => drop('Deleted', (d) => removeTx(d, tx.id))}><Trash2 size={18} /> Delete</button>{/if}
  </Sheet>
{:else if s.is === 'amount'}
  <Sheet title={s.title} {top}>{#if s.hint}<p class="soft center">{s.hint}</p>{/if}<Keypad bind:value={amount} /><button class="btn" onclick={() => { const c = amount; close(() => s.save(c)); }}>Save</button></Sheet>
{:else if s.is === 'alloc'}
  {#if row}{@const rest = view.sum.unassigned + autos.reduce((n, l) => n + l.alloc, 0) + row.alloc - amount}<Sheet title={row.cat.name} {top}>{#if fill}<button class="put" onclick={() => { const id = at; close(() => commit((d) => editPlan(d, view.period, (p) => { p.flow = [id, ...(p.flow ?? []).filter((x) => x !== id)]; delete p.alloc[id]; }), `${row!.cat.name} fills by itself now`)); }}>Fill my yearly limit by itself</button>{:else if allocEffect}<p class="rest effect" class:bad={rest < 0} aria-live="polite">{allocEffect}</p>{:else if rest > 0 && !autos.length}<button class="put" onclick={() => { amount += rest; bump++; }}>Put the other {money(rest)} here</button>{:else}<p class="rest" class:soft={rest >= 0} class:bad={rest < 0} aria-live="polite">{rest < 0 ? `${money(-rest)} more than you have` : autos.length ? 'A month' : 'Nothing left over'}</p>{/if}{#key `${at}${bump}`}<Keypad bind:value={amount} />{/key}
    <div class="two" class:one={!after}><button class="btn" class:quiet={!!after} onclick={() => { saveRow(); close(); }}>{after ? 'Done' : 'Save'}</button>{#if after}<button class="btn" onclick={nextRow}>Next</button>{/if}</div></Sheet>{/if}
{:else if s.is === 'todo'}
  <Sheet title="To sort out" {top}><div class="list picks">{#each app.data ? todos() : [] as t (t.id)}<button class="row" onclick={() => close(t.run)}><span class="ico" style:--k={t.hot ? 'var(--hot)' : 'var(--brand)'}><Icon name={t.icon} /></span><span class="mid"><b>{t.text}</b></span><ChevronRight size={18} /></button>{/each}</div></Sheet>
{:else if s.is === 'choose'}{@const x = s.item()}
  <Sheet title={x?.title ?? ''} {top}>{#if x}<p class="soft">{x.note}</p>
    <div class="chips choose" role="group" aria-label="Category">{#each cats as c (c.id)}<button class="chip" aria-pressed={x.value === c.id} onclick={() => s.pick(c.id)}><Icon name={c.icon} size={17} />{c.name}</button>{/each}<button class="chip new" onclick={() => open({ is: 'editCategory', made: (id) => s.pick(id) })}><Plus size={17} />New</button></div>
    {#if x.value}<button class="btn quiet" onclick={() => s.pick(null)}>No category</button>{:else}<button class="btn quiet" onclick={() => s.skip()}>{x.more ? `Skip, ${x.more} more` : 'Skip'}</button>{/if}{/if}</Sheet>
{:else if s.is === 'compare'}{@const c = app.data ? compare(view.d, view.period, app.now) : null}
  <Sheet title={view.isNow ? 'Against this time last month' : 'Against the month before'} {top}>{#if c}<div class="list picks">{#each c.rows as x (x.cat?.id ?? '')}{@const gap = x.now - x.before}<div class="row"><span class="ico" style:--k={hue(x.cat?.icon ?? 'none')}><Icon name={x.cat?.icon ?? 'none'} /></span><span class="mid"><b>{x.cat?.name ?? 'No category'}</b><small class:bad={gap > 0}>{Math.abs(gap) < 100 ? 'Same' : `${rands(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'}`}</small></span><span class="num">{rands(x.now)}</span></div>{/each}</div>{/if}</Sheet>
{:else if s.is === 'leftover'}
  <Sheet title="Left from last month" {top}><p class="big">{rands(spare)}</p><p class="soft">You finished under budget.</p>
    <div class="list picks">
      <button class="row" onclick={() => useSpare('month', `${rands(spare)} added to your everyday money`)}><span class="ico" style:--k="var(--brand)"><Icon name="wallet" /></span><span class="mid"><b>Add to everyday money</b></span></button>
      {#each view.d.categories.filter((c) => !c.archived && (c.kind === 'save' || hasPot(c))) as c (c.id)}<button class="row" onclick={() => useSpare({ save: c.id }, `${rands(spare)} put in ${c.name}`)}><span class="ico" style:--k={hue(c.icon)}><Icon name={c.icon} /></span><span class="mid"><b>Put in {c.name}</b></span></button>{/each}
    </div>
    <button class="btn quiet" onclick={() => useSpare('leave', 'Left out of your budget')}>Leave it out</button></Sheet>
{:else if s.is === 'pay'}<Sheet title="Monthly pay" {top}><Pay bind:income bind:pay />{#if payEffect}<p class="effect" class:bad={/more than you have/.test(payEffect)} aria-live="polite">{payEffect}</p>{/if}<button class="btn" disabled={!income} onclick={savePay}>Save</button></Sheet>
{:else if s.is === 'category'}
  {@const l = app.data ? lineOf(view.sum, s.id) : undefined}{@const host = l?.cat.parentId ? rootOf(view.d, l.cat.id) : undefined}{@const parts = l?.parts ?? []}
  {#if l?.cat.fund}{@const c = l.cat}{@const f = l.cat.fund}{@const pot = inPot(view.d, c)}{@const need = monthlyNeed(view.d, c, view.period)}
    <Sheet title={c.name} {top}>
      <p class="big">{money(pot)}</p><p class="soft">{f.target ? `of ${money(f.target)}` : 'saved so far'}{f.by ? `, ${f.yearly ? 'due' : 'by'} ${showDate(f.by, { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}</p>
      {#if f.target}<div class="pot k-{c.kind}" role="img" aria-label="{Math.round(Math.min(1, Math.max(0, pot) / f.target) * 100)}% saved"><i style:width="{Math.min(100, Math.max(0, pot) / f.target * 100)}%"></i></div>{/if}
      {#if !f.target || l.auto}{@const look = forecast(view.d, c.id, app.now, c.rate ?? 0)}
        {#if f.target}<p>{pot >= f.target ? 'You have enough.' : look.full ? `Full in about ${look.full} ${look.full === 1 ? 'month' : 'months'} with whatever is left.` : 'Nothing is left over for it yet.'}</p>
        {:else}<div class="ahead">{#each [[12, '1 year'], [36, '3 years'], [60, '5 years']] as [n, t] (n)}<div><b>{rands(Math.floor((look.at[n as number] ?? 0) / 10000) * 10000)}</b><small>{t}</small></div>{/each}</div>
          <div class="rates" role="group" aria-label="Growth a year"><span class="soft">Growth a year</span>{#each [0, .04, .06, .08] as x (x)}<button class="chip" aria-pressed={(c.rate ?? 0) === x} onclick={() => commit((d) => { d.categories.find((q) => q.id === c.id)!.rate = x; })}>{Math.round(x * 100)}%</button>{/each}</div>
          <p class="soft fine">If your plan stays the same.{c.rate ? ' Growth is a guess, and it can also fall.' : ''}</p>{/if}
      {:else}<p>{pot >= f.target ? 'You have enough.' : need !== null ? `${money(need)} a month gets you there${view.waiting ? '' : `. Your plan has ${money(l.alloc)}`}.` : l.alloc ? `At ${money(l.alloc)} a month, about ${Math.ceil((f.target - pot) / l.alloc)} more ${Math.ceil((f.target - pot) / l.alloc) === 1 ? 'month' : 'months'}.` : 'Give it an amount in your plan to start filling it.'}</p>{/if}
      <div class="two" style:margin="16px 0"><button class="btn" onclick={() => open({ is: 'amount', title: 'Put money in', hint: `Comes out of what you have until ${showDate(addDays(view.current.end, 1))}.`, value: 0, save: (x) => { if (x) commit((d) => putTx(d, { id: uid(), date: app.now, amount: x, categoryId: c.id, note: '', source: 'put' }), `${money(x)} put in`); } })}>Put in</button><button class="btn quiet" onclick={() => open({ is: 'amount', title: f.yearly ? `Pay ${c.name}` : 'Spend from it', hint: 'Comes out of the pot, not your everyday money.', value: f.yearly ? f.target : 0, save: (x) => { if (x) { let short = 0; commit((d) => { short = payFrom(d, { id: uid(), date: app.now, amount: x, categoryId: c.id, note: '', source: 'use' }); }, 'Paid from the pot'); if (short && app.toast) app.toast.text = `Paid. ${money(short)} of it wasn't in the pot`; } } })}>{f.yearly ? 'Pay it' : 'Spend'}</button></div>
      {#if !c.archived}{@render facts(c, l.auto, l.alloc)}{/if}
      <div class="list flat">{#each view.d.txs.filter((t) => t.categoryId === c.id).sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 60) as t (t.id)}<TxRow {t} sub={showDate(t.date, { day: 'numeric', month: 'short', year: 'numeric' })} />{:else}{#if !f.start}<p class="empty">Nothing put in yet.</p>{/if}{/each}{#if f.start}<div class="row"><span class="ico" style:--k={hue(c.icon)}><Icon name={c.icon} /></span><span class="mid"><b>Saved before</b></span><span class="num">{money(f.start)}</span></div>{/if}</div>
    </Sheet>
  {:else if l}{@const list = view.d.txs.filter((t) => (t.categoryId === s.id || parts.some((x) => x.cat.id === t.categoryId)) && inPeriod(t, view.period)).sort((a, b) => (a.date < b.date ? 1 : -1))}{@const fixed = l.cat.kind === 'bill' || l.cat.kind === 'save'}{@const done = fixed && !view.history && l.left <= 0 && l.spent > 0}{@const x = view.history || (host && !l.alloc) ? 'none' : pace(l, view.sum, view.period)}{@const on = view.isNow && l.alloc ? dueOn(l.cat, view.period, app.now) : null}{@const bill = l.cat.kind === 'bill'}{@const later = view.period.start > app.now}
    <Sheet title={l.cat.name} {top}>
      {#if later}<p class="big">{money(l.alloc)}</p><p class="soft">Every month from {showDate(view.period.start)}</p>
      {:else if done}<p class="big">{bill ? 'Paid' : 'Moved'}</p><p class="soft">{money(l.spent)}{list.length === 1 ? ` on ${showDate(list[0]!.date)}` : ''}{l.alloc && l.left < 0 ? `, ${money(-l.left)} more than planned` : ''}</p>
      {:else if fixed && !view.history}<p class="big">{money(l.left)}{bill ? ' to pay' : ' to move'}</p>{#if on || l.spent}<p class="soft">{on ? `${on < app.now ? 'Was due' : 'Due'} ${showDate(on)}` : ''}{on && l.spent ? ', ' : ''}{l.spent ? `${money(l.spent)} ${bill ? 'paid' : 'moved'}` : ''}</p>{/if}
      {:else}<p class="big" class:bad={x === 'over'}>{view.history || (host && !l.alloc) ? `${money(l.spent)} spent` : l.left < 0 ? `${money(-l.left)} over` : `${rands(l.left)} left`}</p>{#if view.history || (host && !l.alloc)}<p class="soft">{view.history ? 'Before your budget started' : `Comes out of ${host!.name}`}</p>{:else}{@const moved = host ? 0 : movedBy(view.d, view.period, l.cat.id)}{@const sum = ([{ text: 'Planned', amount: l.alloc - moved }, { text: 'Moved for this month', amount: moved }, { text: 'Kept from before', amount: l.kept }, { text: 'Spent', amount: -l.spent }] satisfies Step[]).filter((q, n) => !n || q.amount)}<button class="how soft" aria-expanded={how} onclick={() => { how = !how; }}>{money(l.spent)} of {money(l.alloc + l.kept)}<i class:up={how}><ChevronDown size={17} /></i></button>{#if how}<Steps steps={sum} total={l.left} label={l.left < 0 ? 'Over' : 'Left'} />{/if}{/if}
        {#if view.isNow && l.alloc > 0 && l.left > 0 && view.sum.daysLeft && !l.cat.keep}<p class="rate" class:bad={x === 'fast'}>{rands(l.left / view.sum.daysLeft)} a day until {showDate(addDays(view.period.end, 1))}</p>{:else if view.isNow && l.left < 0 && !host}<p class="rate">This comes out of your other everyday money.</p>{/if}{/if}
      {#if (view.fixed && !view.history) || later}<div class="gapped"></div>
      {:else if done}<div class="gapped"></div>
      {:else if fixed && !view.history && l.left > 0}<div class="two" style:margin="16px 0"><button class="btn" onclick={() => { const id = l.cat.id, note = `${l.cat.name} ${bill ? 'paid' : 'moved'}`; close(() => commit((d) => { toggleDone(d, id, view.period, app.now); }, note)); }}>{bill ? 'I paid it' : 'I moved it'}</button><button class="btn quiet" onclick={() => open({ is: 'add', categoryId: s.id, ...addOn })}>Other amount</button></div>
      {:else}<div class="two" style:margin="16px 0">{#if view.isNow && l.left < 0 && !host}<button class="btn" onclick={() => open({ is: 'cover', id: l.cat.id })}>Cover it</button><button class="btn quiet" onclick={() => open({ is: 'add', categoryId: s.id })}>Add</button>{:else}<button class="btn" style:grid-column="1 / -1" onclick={() => open({ is: 'add', categoryId: s.id, ...addOn })}>Add spending</button>{/if}</div>{/if}
      {#if l.cat.kind === 'everyday' && !host && !view.history && (parts.length || partsOf(view.d, l.cat.id).length)}<div class="list picks">{#each parts as q (q.cat.id)}<button class="row" onclick={() => open({ is: 'category', id: q.cat.id })}><span class="ico" style:--k={hue(q.cat.icon)}><Icon name={q.cat.icon} /></span><span class="mid"><b>{q.cat.name}</b>{#if q.alloc}<small class:bad={q.left < 0}>{q.left < 0 ? `${money(-q.left)} over its limit` : `${rands(q.left)} left of ${rands(q.alloc)}`}</small>{/if}</span><span class="num">{money(q.spent)}</span></button>{/each}</div>{/if}
      {#if !l.cat.archived && !view.history && !view.fixed}{#if host}<button class="btn bad plain" onclick={() => open({ is: 'editCategory', id: s.id })}>Edit</button>{:else}{@render facts(l.cat, l.auto, l.alloc)}{/if}{/if}
      {#if !later}<div class="list flat">{#each list as t (t.id)}<TxRow {t} sub={showDate(t.date, { weekday: 'short', day: 'numeric', month: 'short' })} />{:else}<p class="empty">{fixed ? (bill ? 'No payments yet.' : 'Nothing yet.') : 'Nothing here yet.'}</p>{/each}</div>{/if}
    </Sheet>{/if}
{:else if s.is === 'editCategory'}
  <Sheet title={old ? 'Edit category' : s.parentId ? `New in ${view.d.categories.find((c) => c.id === inside)?.name ?? 'group'}` : known ? TITLES[kind] : 'New category'} {top}>
    {#if !known && !old}<div class="chips kinds" role="group" aria-label="Kind">{#each Object.entries(LOCKS) as [k, t] (k)}<button class="chip" aria-pressed={kind === k} onclick={() => { kind = k as typeof kind; named(); }}>{t}</button>{/each}</div>{/if}
    {#if (!known && !old) || (yearly && !old)}<p class="soft about">{ABOUT[kind]}</p>{/if}
    <label class="field"><span>Name</span><input bind:value={name} oninput={named} maxlength="40" autocomplete="off" /></label>
    {#if yearly}<div class="two"><MoneyField label="Yearly cost" bind:value={target} /><label class="field"><span>Next due</span><input type="date" min={app.now} bind:value={by} /></label></div>{/if}
    {#if kind === 'everyday' && inside}<MoneyField label="Own limit (optional)" bind:value={limit} />
    {:else if flowIn}<p class="effect flat-effect">Gets whatever is left each month</p>
    {:else if !yearly || fund?.target}<div class="field"><span aria-hidden="true">A month</span><button type="button" class="input" aria-label="A month, {money(monthly)}" onclick={() => open({ is: 'amount', title: 'A month', value: monthly, save: (c) => { per = c; } })}>{money(monthly)}</button>{#if need !== null && fund?.target}<small>{need ? `${money(need)} a month gets you there${planned && planned.start > app.now ? `, from ${showDate(planned.start)}` : ''}` : 'You already have enough'}</small>{/if}</div>{/if}
    {#if more}<div transition:slide={{ duration: 240 }}>
      {#if kind === 'save' || kind === 'goal'}<label class="chk"><input type="checkbox" bind:checked={flowIn} /> Gets whatever is left each month</label>{/if}
      {#if kind === 'goal'}<div class="two"><MoneyField label="Target" bind:value={target} /><label class="field"><span>By</span><input type="date" min={app.now} bind:value={by} /></label></div>{/if}
      {#if hasPot({ kind })}<MoneyField label="Already saved" bind:value={start} />{/if}
      {#if kind === 'save' || (hasPot({ kind }) && view.d.accounts.length)}<label class="field"><span>Kept in</span><select bind:value={linked}><option value="">My bank account</option>{#each view.d.accounts.filter((a) => a.type !== 'spending' || a.id === linked) as a (a.id)}<option value={a.id}>{a.name}</option>{/each}</select></label>{/if}
      {#if kind === 'bill'}<label class="field"><span>Comes off on</span><select bind:value={day}><option value={0}>No set day</option>{#each Array.from({ length: 31 }, (_, i) => i + 1) as n (n)}<option value={n}>{n === 31 ? 'Last day of the month' : n}</option>{/each}</select></label>{/if}
      {#if kind === 'everyday'}
        {#if hosts.length}<label class="field"><span>Part of</span><select bind:value={inside}><option value="">Nothing, it has its own amount</option>{#each hosts as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>{/if}
        {#if !inside}<label class="chk"><input type="checkbox" bind:checked={keeps} /> Keep what's left for the next month</label>{/if}
      {/if}
      {@render icons()}
      {#if old && !old.parentId}<div class="chips kinds" role="group" aria-label="Kind">{#each Object.entries(LOCKS) as [k, t] (k)}<button type="button" class="chip" aria-pressed={kind === k || (k === 'goal' && kind === 'save')} onclick={() => { kind = k === 'goal' && old.kind === 'save' ? 'save' : k as typeof kind; }}>{t}</button>{/each}</div>{/if}</div>
    {:else}<button type="button" class="link more" onclick={() => { more = true; }}>More<ChevronDown size={18} /></button>{/if}
    {#if formEffect}<p class="effect" class:bad={/more than you have/.test(formEffect)} aria-live="polite">{formEffect}</p>{/if}
    <button class="btn" disabled={!name.trim() || (yearly && (!fund?.target || (!by && !!(old ? old.fund?.by : true))))} onclick={saveCategory}>Save</button>
    {#if old}
      {#if old.kind === 'everyday' && !view.history && !view.fixed && view.period.start <= app.now}<button class="btn plain bad" onclick={() => { const l = lineOf(view.sum, old.id); open({ is: 'amount', title: `Total for ${old.name}`, hint: view.isNow ? 'Everything spent on this since payday.' : 'Everything spent on this in that month.', value: Math.max(0, l?.spent ?? 0), save: (c) => commit((d) => setTotal(d, old.id, view.period, c, app.now), 'Total set') }); }}>Set what was spent</button>{/if}
      {#if old.kind === 'everyday' && !old.parentId}<button class="btn plain bad" onclick={() => open({ is: 'editCategory', kind: 'everyday', parentId: old.id })}><Plus size={18} /> Add a part</button>{/if}
      <button class="btn bad" onclick={() => drop(`${old.name} removed`, (d) => removeCategory(d, old.id, view.period), app.sheets.length)}><Trash2 size={18} /> Remove category</button>{#if goneEffect}<p class="soft center">{goneEffect}</p>{/if}{/if}
  </Sheet>
{:else if s.is === 'account'}
  {@const a = view.d.accounts.find((x) => x.id === s.id)}
  {#if a}{@const pts = series(a)}{@const g = growth(a)}{@const here = places(view.d, app.now).find((p) => p.account?.id === a.id)}{@const saves = view.d.categories.find((c) => c.kind === 'save' && !c.archived && c.accountId === a.id)}
    <Sheet title={a.name} {top}>
      <p class="big">{money(worth(a))}</p>
      {#if g !== null}<p class="soft"><b class:bad={g < 0} class:good={g >= 0}>{g < 0 ? '' : '+'}{money(g)}</b> growth, not counting money you moved in or out</p>{/if}
      {#if pts.length > 1}<div style:margin-top="18px"><LineChart points={pts} /></div>{/if}
      {#if a.type === 'taxfree'}<div style:margin-top="16px"><TaxFree /></div>{/if}
      <div class="two" style:margin="18px 0"><button class="btn" onclick={() => open({ is: 'move', accountId: a.id })}>Move money</button><button class="btn quiet" onclick={() => open({ is: 'entry', accountId: a.id })}>Update balance</button></div>
      {#if here?.pots.length}<div class="list picks"><PotList pots={[...here.pots, ...(here.free ? [{ id: 'rest', name: here.free < 0 ? 'Short' : saves && saves.name !== a.name ? saves.name : 'Everything else', icon: here.free < 0 ? 'none' : TYPES[a.type][1], amount: here.free }] : [])]} /></div>{#if here.free < 0}<p class="soft" style:margin="-4px 4px 16px">These add up to more than is in the account. Update the balance, or move one of them.</p>{/if}{/if}
      <div class="list flat">{#each [...a.entries].map((e, i) => ({ e, i })).sort((x, y) => (x.e.date < y.e.date ? 1 : x.e.date > y.e.date ? -1 : y.i - x.i)).slice(0, 60) as { e } (e.id)}<button class="row line" disabled={!!e.txId || a.entries.length < 2} onclick={() => open({ is: 'confirm', title: e.kind === 'balance' ? 'Balance' : e.amount < 0 ? 'Money out' : 'Money in', body: `${money(Math.abs(e.amount))} on ${showDate(e.date, { day: 'numeric', month: 'long', year: 'numeric' })}`, action: 'Delete', danger: true, run: () => commit((d) => { const x = d.accounts.find((q) => q.id === a.id)!; x.entries = x.entries.filter((q) => q.id !== e.id); }, 'Entry deleted') })}><span class="mid"><b>{e.kind === 'balance' ? 'Balance' : e.amount < 0 ? 'Money out' : 'Money in'}</b><small>{showDate(e.date, { day: 'numeric', month: 'short', year: 'numeric' })}</small></span><span class="num">{money(Math.abs(e.amount))}</span></button>{/each}</div>
      <button class="btn bad plain" onclick={() => open({ is: 'editAccount', id: a.id })}>Edit account</button>
    </Sheet>{/if}
{:else if s.is === 'entry'}{@const a = view.d.accounts.find((x) => x.id === s.accountId)}
  {#if a}<Sheet title={a.entries.length ? 'Update balance' : a.name} {top}><p class="soft center">What your bank or investment app shows now.</p><Keypad bind:value={amount} label="Balance" />
    {#if a.entries.length}<p class="effect" aria-live="polite">{amount === worth(a) ? 'Same as before' : `${money(Math.abs(amount - worth(a)))} ${amount > worth(a) ? 'growth' : 'less'}. Your budget stays the same`}</p><When bind:value={date} />{/if}
    <button class="btn" disabled={!date} onclick={() => { const c = amount, on = date; close(() => commit((d) => read(d, s.accountId, c, on))); }}>Save</button>
    {#if !a.entries.length}<button class="btn bad plain" onclick={() => open({ is: 'editAccount', id: a.id })}>Edit account</button>{/if}</Sheet>{/if}
{:else if s.is === 'move'}{@const a = view.d.accounts.find((x) => x.id === s.accountId)}
  {#if a}<Sheet title={a.name} {top}>
    <div class="seg" role="group" aria-label="Which way"><button aria-pressed={!outward} onclick={() => { outward = false; }}>Money in</button><button aria-pressed={outward} onclick={() => { outward = true; }}>Money out</button></div>
    <Keypad bind:value={amount} /><When bind:value={date} />
    {#if linkedPot}<label class="chk"><input type="checkbox" bind:checked={inBudget} /> {outward ? 'Add it to my everyday money' : 'It came from my budget'}</label>{/if}
    {#if amount}<p class="effect" aria-live="polite">{linkedPot && inBudget ? (outward ? `${money(amount)} more to spend this month` : `Counts towards the ${money(lineOf(view.sum, linkedPot.id)?.alloc ?? 0)} planned for it`) : 'Your budget stays the same'}</p>{/if}
    <button class="btn" disabled={!amount || !date} onclick={moveMoney}>Save</button></Sheet>{/if}
{:else if s.is === 'balances'}
  {#if turn}<Sheet title={turn.name} {top}><p class="soft center">{turn.entries.length ? "Change it if it's different now." : 'What it shows now.'}</p>{#key turn.id}<Keypad bind:value={amount} label="Balance" />{/key}
    <button class="btn" onclick={nextBalance}>{turnAt < order.length - 1 ? 'Next' : 'Done'}</button></Sheet>{/if}
{:else if s.is === 'flow'}
  <Sheet title="Left over money" {top}><p class="soft">{line.length ? "The first one gets it. When it's full, the next one does." : 'Choose who gets it each month.'}</p>
    {#if line.length}<div class="list picks line-up">{#each line as l, i (l.cat.id)}<div class="row"><span class="ico" style:--k={hue(l.cat.icon)}><Icon name={l.cat.icon} /></span><span class="mid"><b>{l.cat.name}</b><small>{money(l.alloc)}{l.cat.fund?.target ? `, until ${rands(l.cat.fund.target)}` : ''}</small>{#if isTaxFree(l.cat)}<button class="pace" onclick={() => commit((d) => { const c = d.categories.find((x) => x.id === l.cat.id)!; if (c.fast) delete c.fast; else c.fast = true; })}>{l.cat.fast ? 'As fast as possible' : 'Spread over the year'}</button>{/if}</span>{#if i}<button class="icon-btn" aria-label="Move {l.cat.name} up" onclick={() => reflow((ids) => { const x = [...ids]; [x[i - 1], x[i]] = [x[i]!, x[i - 1]!]; return x; })}><ArrowUp size={20} /></button>{/if}<button class="icon-btn" aria-label="Take {l.cat.name} out" onclick={() => reflow((ids) => ids.filter((x) => x !== l.cat.id))}><X size={20} /></button></div>{/each}</div>{/if}
    {#if others.length}<div class="list picks">{#each others as l (l.cat.id)}<button class="row" onclick={() => { const tf = isTaxFree(l.cat); reflow((ids) => (tf ? [l.cat.id, ...ids] : [...ids, l.cat.id]), l.cat.id); if (tf && !view.d.taxfree) open({ is: 'taxfree' }); }}><span class="ico" style:--k={hue(l.cat.icon)}><Icon name={l.cat.icon} /></span><span class="mid"><b>{line.length ? 'Add ' : ''}{l.cat.name}</b></span><Plus size={20} /></button>{/each}</div>{:else if !line.length}<div class="list picks"><button class="row" onclick={() => open({ is: 'editCategory', kind: 'goal' })}><span class="ico" style:--k="var(--brand)"><Plus size={20} /></span><span class="mid"><b>Add saving</b></span></button></div>{/if}
    <button class="btn" onclick={() => close()}>Done</button></Sheet>
{:else if s.is === 'payday'}
  <Sheet title="What came in?" {top}><Keypad bind:value={amount} />{#if paidEffect}<p class="effect" class:bad={/more than you have/.test(paidEffect)} aria-live="polite">{paidEffect}</p>{/if}
    {#if amount === usual}<button class="btn" onclick={() => paidIn(false)}>Yes, {money(usual)}</button>{:else}<div class="two"><button class="btn" disabled={!amount} onclick={() => paidIn(false)}>This month only</button><button class="btn quiet" disabled={!amount} onclick={() => paidIn(true)}>Every month</button></div>{/if}</Sheet>
{:else if s.is === 'cover'}
  <Sheet title="Cover {lineOf(view.sum, s.id)?.cat.name ?? ''}" {top}><p class="big">{money(short)}</p><p class="soft">Take it from, this month only</p>
    <div class="list picks">{#each sources as x (x.id)}<button class="row" onclick={() => coverFrom(x.id, x.left)}><span class="ico" style:--k={hue(x.icon)}><Icon name={x.icon} /></span><span class="mid"><b>{x.name}</b></span><span class="num">{rands(x.left)}</span></button>{:else}<p class="empty">Nothing has money left this month.</p>{/each}</div></Sheet>
{:else if s.is === 'taxfree'}{@const y = taxYear(app.now)}
  <Sheet title="Tax-free limit" {top}><p class="soft" style:margin-bottom="14px">What you've put in, not what it's worth now. Your provider can tell you.</p>
    <MoneyField label="Since {showDate(y.start, { day: 'numeric', month: 'long', year: 'numeric' })}" bind:value={yearIn} /><MoneyField label="In your whole life" bind:value={lifeIn} />
    <button class="btn" onclick={() => { const a = yearIn, b = lifeIn; close(() => commit((d) => setUsed(d, app.now, a, b), 'Saved')); }}>Save</button></Sheet>
{:else if s.is === 'bank'}<Sheet title={places(view.d, app.now)[0]?.account?.name ?? 'Bank account'} {top}><Bank /></Sheet>
{:else if s.is === 'bankcheck'}<Sheet title="Check my bank" {top}><Bank check /></Sheet>
{:else if s.is === 'changes'}<Sheet title="Recent changes" {top}><Changes /></Sheet>
{:else if s.is === 'place'}{@const c = view.d.categories.find((x) => x.id === s.id)}
  {#if c}{@const now = whereIs(view.d, c)}{@const others = view.d.accounts.filter((a) => a.type !== 'spending')}{@const from = Object.entries(now).filter(([id, n]) => id !== placeTo && n > 0)}{@const elsewhere = from.reduce((n, [, x]) => n + x, 0)}
  <Sheet title="Where is {c.name}?" {top}>
    <div class="list picks"><button class="row" aria-pressed={!placeTo} onclick={() => { placeTo = ''; placeAll = false; }}><span class="ico" style:--k={hue('bank')}><Icon name="bank" /></span><span class="mid"><b>My bank account</b></span>{#if !placeTo}<Check size={20} color="var(--brand)" />{/if}</button>{#each others as a (a.id)}<button class="row" aria-pressed={placeTo === a.id} onclick={() => { placeTo = a.id; }}><span class="ico" style:--k={hue(TYPES[a.type][1])}><Icon name={TYPES[a.type][1]} /></span><span class="mid"><b>{a.name}</b></span>{#if now[a.id]}<span class="num">{money(now[a.id]!)}</span>{/if}{#if placeTo === a.id}<Check size={20} color="var(--brand)" />{/if}</button>{/each}<button class="row" onclick={() => open({ is: 'editAccount' })}><span class="ico"><Plus size={19} /></span><span class="mid"><b>Add an account</b></span></button></div>
    {#if placeTo && elsewhere}<label class="chk"><input type="checkbox" bind:checked={placeAll} /> {from.every(([id]) => !id) ? `Add the ${money(elsewhere)} to its balance` : `I moved the ${money(elsewhere)} there too`}</label>{/if}
    <p class="soft" style:margin-bottom="14px">{placeTo ? (elsewhere && !placeAll ? (from.every(([id]) => !id) ? 'Leave it off if the balance already has it.' : 'Only new money goes there.') : 'New money goes there.') : 'It stays with your everyday money.'}</p>
    <button class="btn" onclick={() => { const id = c.id, to = placeTo || null, all = placeAll && elsewhere > 0; close(() => commit((d) => setPlace(d, id, to, all, app.now, uid), 'Saved')); }}>Save</button></Sheet>{/if}
{:else if s.is === 'bring'}<Sheet title="Import a budget" {top} full><Bring /></Sheet>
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
  .effect { margin: 4px 0 14px; padding: 10px 14px; border-radius: 16px; background: var(--tint); color: var(--brand); font-weight: 600; font-size: 15px; text-align: center; } .effect.bad { background: color-mix(in srgb, var(--hot) 14%, transparent); color: var(--hot); } .small { display: flex; justify-content: space-between; margin: 0 2px 6px; } .small button { min-height: 44px; padding: 0 8px; color: var(--brand); font-weight: 550; font-size: 15px; } .more { margin: -6px 0 10px; } .facts .row { min-height: 50px; } .facts .row::before { left: 16px !important; } .facts .num { font-weight: 500; overflow: hidden; text-overflow: ellipsis; } .facts :global(svg) { color: var(--soft); flex: none; margin-left: -6px; }
  .how { display: inline-flex; align-items: center; gap: 4px; min-height: 44px; } .how i { display: grid; transition: rotate .25s var(--ease); } .how i.up { rotate: 180deg; }
  .pace { display: block; min-height: 44px; color: var(--brand); font-size: 15px; font-weight: 550; text-align: left; }
  .ahead { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin: 16px 0 12px; } .ahead div { padding: 12px 6px; border-radius: 16px; background: var(--sunk); text-align: center; } .ahead b { display: block; font-size: 17px; letter-spacing: -.01em; white-space: nowrap; } .ahead small { color: var(--soft); } .rates { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 15px; } .rates span { flex: 1; white-space: nowrap; } .rates { flex-wrap: nowrap; } .rates .chip { padding: 0 10px; } .line-up .row { gap: 8px; padding-right: 4px; } .line-up b { white-space: normal; } .line-up .icon-btn { width: 44px; margin: 0 -4px; } .fine { font-size: 14px; margin-top: 8px; }
  .rate { margin-top: 10px; font-weight: 550; } .gapped { height: 16px; }
  .two > .btn { padding: 0 8px; text-align: center; white-space: nowrap; } .choose { margin: 16px 0 20px; } .one { grid-template-columns: 1fr !important; } .picks { margin: 14px -4px 16px; background: var(--sunk); }
  .note { min-height: 46px; margin-bottom: 12px; } .cats { max-height: max(150px, 100dvh - 540px); overflow-y: auto; margin: 0 -4px 14px; padding: 2px 4px; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; } .center { text-align: center; margin-bottom: 8px; } .big { font-size: 38px; font-weight: 670; letter-spacing: -.03em; line-height: 1.15; } .flat { margin: 0 -14px; background: none; } .good { color: var(--green); } .plain { color: var(--brand); } .danger { background: var(--bad); color: var(--card); }
  .chk { display: flex; align-items: center; gap: 10px; min-height: 44px; margin-bottom: 12px; font-size: 15px; } .chk input { width: 22px; height: 22px; flex: none; accent-color: var(--brand); }
  .about { margin: -4px 0 16px; } .need { background: var(--tint); padding: 12px 14px; border-radius: 12px; margin-bottom: 16px; font-weight: 550; } .pot { height: 10px; border-radius: 5px; background: var(--sunk); margin: 14px 0; overflow: hidden; } .pot i { display: block; height: 100%; border-radius: 5px; background: var(--k); transition: width .5s var(--ease); } .new { color: var(--brand); } .two :global(.field) { margin-bottom: 0; } .kinds { margin-bottom: 14px; } .kinds .chip { padding: 0 13px; }
  .iconpick { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 52px; margin-bottom: 16px; } .iconpick b { font-weight: 550; } .iconpick i { margin-left: auto; color: var(--soft); display: grid; transition: rotate .25s var(--ease); } .iconpick i.up { rotate: 180deg; }
  .put { display: block; margin: 0 auto 6px; min-height: 44px; padding: 0 18px; border-radius: 22px; background: var(--tint); color: var(--brand); font-weight: 600; } .rest { min-height: 44px; margin-bottom: 6px; display: grid; place-items: center; }
  .icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(46px, 1fr)); gap: 6px; margin-bottom: 20px; } .icons button { height: 46px; display: grid; place-items: center; border-radius: 12px; color: var(--soft); } .icons [aria-pressed=true] { background: var(--brand); color: var(--on-brand); } .line::before { left: 14px !important; } .line { text-align: left; }
</style>
