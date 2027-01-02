<script lang="ts">
  import { untrack } from 'svelte';
  import { ChevronDown, ChevronRight, FileUp, Search, X } from '@lucide/svelte';
  import { addDays, compare, inPeriod, isMove, money, rands, rootOf, search, showDate, spentOf, type Tx } from '../lib/budget';
  import { app, open, view } from '../store.svelte';
  import { slide } from 'svelte/transition';
  import Icon from './Icon.svelte';
  import Months from './Months.svelte';
  import TxRow from './TxRow.svelte';
  let filter = $state<string | null | 'all'>(untrack(() => app.only));
  untrack(() => { app.only = 'all'; });
  const p = $derived(view.period), all = $derived(view.d.txs.filter((t) => inPeriod(t, p))), used = $derived(view.d.categories.filter((c) => all.some((t) => t.categoryId === c.id || rootOf(view.d, t.categoryId)?.id === c.id)));
  /** A category also shows what's inside it. */
  const fits = (t: Tx) => t.categoryId === filter || (!!filter && rootOf(view.d, t.categoryId)?.id === filter);
  const shown = $derived(filter === 'all' || !all.some((t) => fits(t)) ? all : all.filter(fits));
  let finding = $state(false), text = $state(''), moved = $state(false);
  const found = $derived(finding ? search(view.d, text) : []);
  // Savings and goals sit apart, so the days add up to what was spent.
  const everything = $derived(shown === all), moves = $derived(everything ? all.filter((t) => isMove(view.d, t)).sort((a, b) => (a.date < b.date ? 1 : -1)) : []);
  const listed = $derived(finding ? found.slice(0, 200) : everything ? all.filter((t) => !isMove(view.d, t)) : shown);
  const against = $derived(compare(view.d, p, app.now)), gap = $derived(against ? against.now - against.before : 0);
  /** Everyday money and bills apart, so the first one matches Budget. */
  const split = $derived.by(() => { let day = 0, other = 0; for (const t of all) if (!isMove(view.d, t)) { const c = rootOf(view.d, t.categoryId); if (!c || c.kind === 'everyday') day += t.amount; else other += t.amount; } return { day, other }; });
  const focus = (el: HTMLInputElement) => { el.focus(); };
  const sum = (l: Tx[]) => (finding || everything ? spentOf(view.d, l) : l.reduce((n, t) => n + t.amount, 0));
  const days = $derived.by(() => { const m = new Map<string, Tx[]>(); for (const t of listed) m.set(t.date, [t, ...(m.get(t.date) ?? [])]); return [...m].sort((a, b) => (a[0] < b[0] ? 1 : -1)); });
  const day = (d: string) => (d === app.now ? 'Today' : d === addDays(app.now, -1) ? 'Yesterday' : showDate(d, finding ? { day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'long', day: 'numeric', month: 'long' }));
</script>
<div class="page">
  {#if finding}<div class="find"><Search size={19} /><input type="search" placeholder="Shop, note or amount" aria-label="Search all spending" enterkeyhint="search" bind:value={text} use:focus /><button class="icon-btn" aria-label="Close search" onclick={() => { finding = false; text = ''; }}><X size={21} /></button></div>
    {#if found.length}<p class="soft count">{found.length} found, {money(sum(found))}</p>{/if}
  {:else}
  <header><h1>Spending</h1><div class="acts"><button class="icon-btn" aria-label="Search" onclick={() => { finding = true; }}><Search size={21} /></button><button class="link" onclick={() => open({ is: 'import' })}><FileUp size={18} /> {view.d.draft?.length ? 'Finish import' : 'Import'}</button></div></header>
  {#if everything && split.day && split.other}<div class="totals"><div><p class="total">{rands(split.day)}</p><span>Everyday</span></div><div><p class="total">{rands(split.other)}</p><span>Bills</span></div></div>{:else}<p class="total">{money(sum(shown))}</p>{/if}<div class="in"><Months /></div>
  {#if against && everything}<button class="against" onclick={() => open({ is: 'compare' })}>Everyday is {Math.abs(gap) < 100 ? 'the same as' : `${rands(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than`} {view.isNow ? 'last month' : 'the month before'}<ChevronRight size={17} /></button>{/if}
  {#if used.length + +all.some((t) => t.categoryId === null) > 1}<div class="filter" role="group" aria-label="Show"><button class="chip" aria-pressed={filter === 'all'} onclick={() => { filter = 'all'; }}>All</button>{#if all.some((t) => t.categoryId === null)}<button class="chip" aria-pressed={filter === null} onclick={() => { filter = null; }}>No category</button>{/if}{#each used as c (c.id)}<button class="chip" aria-pressed={filter === c.id} onclick={() => { filter = c.id; }}>{c.name}</button>{/each}</div>{/if}
  {#if moves.length}<div class="list moves"><button class="row" aria-expanded={moved} onclick={() => { moved = !moved; }}><span class="ico" style:--k="var(--green)"><Icon name="piggy" /></span><span class="mid"><b>Moved to savings</b></span><span class="num">{money(moves.reduce((n, t) => n + t.amount, 0))}</span><i class:up={moved}><ChevronDown size={18} /></i></button>{#if moved}<div transition:slide={{ duration: 240 }}>{#each moves as t (t.id)}<TxRow {t} sub={showDate(t.date)} />{/each}</div>{/if}</div>{/if}
  {/if}
  {#each days as [date, txs] (date)}
    <div class="sect"><h2>{day(date)}</h2><span>{money(sum(txs))}</span></div>
    <div class="list">{#each txs as t (t.id)}<TxRow {t} />{/each}</div>
  {:else}{#if !finding || text.trim()}<div class="list empty" style:margin-top="20px">{finding ? 'Nothing found' : 'Nothing spent yet'}</div>{/if}{/each}
</div>
<style>
  .acts { display: flex; align-items: center; gap: 4px; } .against { display: flex; align-items: center; gap: 4px; min-height: 44px; margin: -6px 0 0 6px; color: var(--brand); font-weight: 550; font-size: 15px; } .moves { margin-top: 20px; } .moves i { display: grid; color: var(--soft); transition: rotate .25s var(--ease); } .moves i.up { rotate: 180deg; }
  .find { display: flex; align-items: center; gap: 10px; min-height: 52px; padding-left: 16px; border-radius: 26px; background: var(--card); color: var(--soft); } .find input { flex: 1; min-width: 0; min-height: 50px; border: 0; background: none; color: var(--ink); outline: 0; } .find input::-webkit-search-cancel-button { display: none; } .find:focus-within { outline: 2px solid var(--brand); } .count { margin: 14px 6px -10px; }
  .totals { display: flex; gap: 32px; color: var(--soft); font-size: 15px; } .totals .total { color: var(--ink); font-size: 32px; } .totals span { margin-left: 6px; } .page :global(.sect) { margin: 14px 0 4px; } .page :global(.list .row) { min-height: 52px; padding-top: 7px; padding-bottom: 7px; } .page :global(.list .ico) { width: 34px; height: 34px; }
  .total { font-size: 40px; font-weight: 600; letter-spacing: -.04em; line-height: 1.1; margin: 10px 6px 4px; } .in { margin: 0 6px; color: var(--soft); min-height: 44px; display: flex; } .in :global(.when > .icon-btn:first-child) { margin-left: -14px; } .in :global(.dates) { padding-left: 0 !important; }
  .filter { display: flex; gap: 8px; overflow-x: auto; margin: 8px -16px 0; padding: 0 16px; scrollbar-width: none; } .filter .chip { flex: none; min-height: 44px; } .filter .chip[aria-pressed=false] { background: var(--card); } .sect h2 { font-size: 15px; }
</style>
