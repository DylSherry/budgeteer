<script module lang="ts">export const TYPES = { savings: ['Savings', 'piggy'], taxfree: ['Tax-free savings', 'shield'], investment: ['Investment', 'growth'], spending: ['Spending account', 'wallet'] } as const;</script>
<script lang="ts">
  import { Plus } from '@lucide/svelte';
  import { dayDiff, rands, series, showDate, totalSeries, worth } from '../lib/budget';
  import { app, open, view } from '../store.svelte';
  import Icon, { hue } from './Icon.svelte';
  import LineChart from './LineChart.svelte';
  const total = $derived(totalSeries(view.d.accounts));
</script>
<div class="page">
  <header><h1>Accounts</h1></header>
  {#if view.d.accounts.length}
    <section class="hero"><p class="big">{rands(total.at(-1)?.value ?? 0)}</p>{#if total.length > 1}<LineChart points={total} />{/if}</section>
  {/if}
  <div class="list" style:margin-top="22px">
    {#each view.d.accounts as a (a.id)}{@const last = series(a).at(-1)}
      <button class="row k-save" onclick={() => open({ is: 'account', id: a.id })}><span class="ico" style:--k={hue(TYPES[a.type][1])}><Icon name={TYPES[a.type][1]} /></span><span class="mid"><b>{a.name}</b><small class:warn={last && dayDiff(last.date, app.now) > 35}>{!last ? 'No balance yet' : dayDiff(last.date, app.now) > 35 ? `Updated ${showDate(last.date)}` : ''}</small></span><span class="num">{rands(worth(a))}</span></button>
    {:else}<div class="empty"><b>No accounts yet</b>Add your savings and investments to watch them change over time.</div>{/each}
    <button class="row add" onclick={() => open({ is: 'editAccount' })}><span class="ico"><Plus size={19} /></span>Add an account</button>
  </div>
</div>
<style>.big { font-size: 50px; font-weight: 600; letter-spacing: -.04em; line-height: 1.1; margin-bottom: 14px; } .hero { padding: 18px 6px 6px; } .add { color: var(--brand); font-weight: 600; } .add .ico { color: var(--brand); background: var(--tint); }</style>
