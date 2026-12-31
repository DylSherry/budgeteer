<script lang="ts">
  import { untrack } from 'svelte';
  import { FileUp } from '@lucide/svelte';
  import { addDays, inPeriod, money, showDate, spentOf, type Tx } from '../lib/budget';
  import { app, open, view } from '../store.svelte';
  import Months from './Months.svelte';
  import TxRow from './TxRow.svelte';
  let filter = $state<string | null | 'all'>(untrack(() => app.only));
  untrack(() => { app.only = 'all'; });
  const p = $derived(view.period), all = $derived(view.d.txs.filter((t) => inPeriod(t, p))), used = $derived(view.d.categories.filter((c) => all.some((t) => t.categoryId === c.id)));
  const shown = $derived(filter === 'all' || !all.some((t) => t.categoryId === filter) ? all : all.filter((t) => t.categoryId === filter));
  const sum = (l: Tx[]) => (shown === all ? spentOf(view.d, l) : l.reduce((n, t) => n + t.amount, 0));
  const days = $derived.by(() => { const m = new Map<string, Tx[]>(); for (const t of shown) m.set(t.date, [t, ...(m.get(t.date) ?? [])]); return [...m].sort((a, b) => (a[0] < b[0] ? 1 : -1)); });
  const day = (d: string) => (d === app.now ? 'Today' : d === addDays(app.now, -1) ? 'Yesterday' : showDate(d, { weekday: 'long', day: 'numeric', month: 'long' }));
</script>
<div class="page">
  <header><h1>Spending</h1><button class="link" onclick={() => open({ is: 'import' })}><FileUp size={18} /> {view.d.draft?.length ? 'Finish import' : 'Import'}</button></header>
  <p class="total">{money(sum(shown))}</p><div class="in"><Months /></div>
  {#if used.length + +all.some((t) => t.categoryId === null) > 1}<div class="filter" role="group" aria-label="Show"><button class="chip" aria-pressed={filter === 'all'} onclick={() => { filter = 'all'; }}>All</button>{#if all.some((t) => t.categoryId === null)}<button class="chip" aria-pressed={filter === null} onclick={() => { filter = null; }}>No category</button>{/if}{#each used as c (c.id)}<button class="chip" aria-pressed={filter === c.id} onclick={() => { filter = c.id; }}>{c.name}</button>{/each}</div>{/if}
  {#each days as [date, txs] (date)}
    <div class="sect"><h2>{day(date)}</h2><span>{money(sum(txs))}</span></div>
    <div class="list">{#each txs as t (t.id)}<TxRow {t} />{/each}</div>
  {:else}<div class="list empty" style:margin-top="20px">Nothing spent yet</div>{/each}
</div>
<style>
  .total { font-size: 40px; font-weight: 600; letter-spacing: -.04em; line-height: 1.1; margin: 10px 6px 4px; } .in { margin-left: 6px; color: var(--soft); min-height: 44px; display: flex; } .in :global(.when > .icon-btn:first-child) { margin-left: -14px; } .in :global(.dates) { padding-left: 0 !important; }
  .filter { display: flex; gap: 8px; overflow-x: auto; margin: 8px -16px 0; padding: 0 16px; scrollbar-width: none; } .filter .chip { flex: none; min-height: 40px; } .filter .chip[aria-pressed=false] { background: var(--card); } .sect h2 { font-size: 15px; }
</style>
