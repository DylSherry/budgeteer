<script module lang="ts">export const TYPES = { savings: ['Savings', 'piggy'], taxfree: ['Tax-free savings', 'shield'], investment: ['Investment', 'growth'], spending: ['Bank account', 'bank'] } as const;</script>
<script lang="ts">
  import { ChevronDown, CircleHelp, Plus } from '@lucide/svelte';
  import { slide } from 'svelte/transition';
  import { dayDiff, lastRead, money, rands, showDate, totalSeries } from '../lib/budget';
  import { everything, places } from '../lib/places';
  import { app, open, view } from '../store.svelte';
  import Icon, { hue } from './Icon.svelte';
  import LineChart from './LineChart.svelte';
  import PotList from './PotList.svelte';
  const all = $derived(places(view.d, app.now)), bank = $derived(all[0]!), others = $derived(all.filter((p) => p.account && !p.main)), lost = $derived(all.find((p) => !p.account && !p.main));
  const total = $derived(everything(all)), points = $derived(totalSeries(others.map((p) => p.account!))), started = $derived(!!bank.total || bank.pots.length > 0);
  let chart = $state(false);
</script>
<div class="page">
  <header><h1>Accounts</h1>{#if others.filter((p) => p.account!.entries.length).length > 1}<button class="link" onclick={() => open({ is: 'balances' })}>Update balances</button>{/if}</header>
  {#if total || started}
    <button class="hero" disabled={points.length < 2} aria-expanded={points.length > 1 ? chart : undefined} onclick={() => { chart = !chart; }}><span class="big">{rands(total)}</span><span class="soft">Everything you have{#if points.length > 1}<i class:up={chart}><ChevronDown size={18} /></i>{/if}</span></button>
    {#if chart && points.length > 1}<div class="chart" transition:slide={{ duration: 240 }}><p class="soft">Savings and investments</p><LineChart {points} /></div>{/if}
  {/if}
  {#if started}<div class="list"><button class="row" onclick={() => open({ is: 'bank' })}><span class="ico" style:--k={hue('bank')}><Icon name="bank" /></span><span class="mid"><b>{bank.account?.name ?? 'Bank account'}</b></span><span class="num">{money(bank.total)}</span></button><div class="in"><PotList pots={bank.pots} /></div></div>{/if}
  <div class="list" style:margin-top="12px">
    {#each others as p (p.account!.id)}{@const a = p.account!}{@const read = lastRead(a)}{@const names = p.pots.map((x) => x.name).filter((n) => n !== a.name)}
      <button class="row" onclick={() => open(a.entries.length || p.pots.length ? { is: 'account', id: a.id } : { is: 'entry', accountId: a.id })}><span class="ico" style:--k={hue(TYPES[a.type][1])}><Icon name={TYPES[a.type][1]} /></span><span class="mid"><b>{a.name}</b>{#if p.free < 0}<small class="bad">{money(-p.free)} short</small>{:else if read && dayDiff(read, app.now) > 35}<small class="warn">Updated {showDate(read)}</small>{:else if names.length}<small>{names.join(', ')}</small>{/if}</span>{#if a.entries.length}<span class="num">{money(p.total)}</span>{:else}<span class="need">Add balance</span>{/if}</button>
    {/each}
    <button class="row add" onclick={() => open({ is: 'editAccount' })}><span class="ico"><Plus size={19} /></span>Add an account</button>
  </div>
  {#if lost}<div class="list" style:margin-top="12px"><div class="row"><span class="ico" style:--k="var(--hot)"><CircleHelp size={20} /></span><span class="mid"><b>Where is this?</b><small>Tap each one to say</small></span></div><div class="in">{#each lost.pots as x (x.id)}<button class="row" onclick={() => open({ is: 'place', id: x.id })}><span class="mid"><b>{x.name}</b></span><span class="num">{money(x.amount)}</span></button>{/each}</div></div>{/if}
</div>
<style>
  .need { color: var(--brand); font-weight: 600; } .big { display: block; font-size: 50px; font-weight: 600; letter-spacing: -.04em; line-height: 1.1; } .hero { display: block; width: 100%; padding: 14px 6px 20px; text-align: left; } .hero .soft { display: inline-flex; align-items: center; gap: 4px; font-size: 15px; margin-top: 6px; } .hero i { display: grid; transition: rotate .25s var(--ease); } .hero i.up { rotate: 180deg; }
  .chart { padding: 0 6px 22px; } .chart p { margin-bottom: 10px; } .add { color: var(--brand); font-weight: 600; } .add .ico { color: var(--brand); background: var(--tint); } .mid small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .in { position: relative; padding-left: 14px; } .in::before { content: ''; position: absolute; top: 0; left: 16px; right: 16px; border-top: 1px solid var(--line); } .in :global(b) { font-weight: 450 !important; }
</style>
