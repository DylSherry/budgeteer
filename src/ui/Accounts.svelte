<script module lang="ts">export const TYPES = { savings: ['Savings', 'piggy'], taxfree: ['Tax-free savings', 'shield'], investment: ['Investment', 'growth'], spending: ['Spending account', 'wallet'] } as const;</script>
<script lang="ts">
  import { Plus } from '@lucide/svelte';
  import { dayDiff, lastRead, rands, series, showDate, totalSeries, worth } from '../lib/budget';
  import { app, open, view } from '../store.svelte';
  import Icon, { hue } from './Icon.svelte';
  import LineChart from './LineChart.svelte';
  import Pots from './Pots.svelte';
  let pots = $state(false);
  const total = $derived(totalSeries(view.d.accounts));
</script>
<div class="page">
  <header><h1>Accounts</h1>{#if view.d.accounts.filter((a) => a.entries.length).length > 1}<button class="link" onclick={() => open({ is: 'balances' })}>Update all</button>{/if}</header>
  <div class="seg" role="group" aria-label="Show"><button aria-pressed={!pots} onclick={() => { pots = false; }}>Balances</button><button aria-pressed={pots} onclick={() => { pots = true; }}>Pots</button></div>
  {#if pots}<Pots />{:else}
  {#if total.length}
    <section class="hero"><p class="big">{rands(total.at(-1)?.value ?? 0)}</p>{#if total.length > 1}<LineChart points={total} />{/if}</section>
  {/if}
  <div class="list" style:margin-top="22px">
    {#each view.d.accounts as a (a.id)}{@const last = series(a).at(-1)}{@const read = lastRead(a)}
      <button class="row" onclick={() => open(last ? { is: 'account', id: a.id } : { is: 'entry', accountId: a.id })}><span class="ico" style:--k={hue(TYPES[a.type][1])}><Icon name={TYPES[a.type][1]} /></span><span class="mid"><b>{a.name}</b>{#if read && dayDiff(read, app.now) > 35}<small class="warn">Updated {showDate(read)}</small>{/if}</span>{#if last}<span class="num">{rands(worth(a))}</span>{:else}<span class="need">Add balance</span>{/if}</button>
    {:else}<div class="empty"><b>No accounts yet</b>Add your savings and investments to watch them change over time.</div>{/each}
    <button class="row add" onclick={() => open({ is: 'editAccount' })}><span class="ico"><Plus size={19} /></span>Add an account</button>
  </div>
  {/if}
</div>
<style>.need { color: var(--brand); font-weight: 600; } .big { font-size: 50px; font-weight: 600; letter-spacing: -.04em; line-height: 1.1; margin-bottom: 14px; } .hero { padding: 18px 6px 6px; } .add { color: var(--brand); font-weight: 600; } .add .ico { color: var(--brand); background: var(--tint); }</style>
