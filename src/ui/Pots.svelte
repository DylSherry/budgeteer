<script lang="ts">
  import { ChevronDown, CircleHelp } from '@lucide/svelte';
  import { slide } from 'svelte/transition';
  import { money } from '../lib/budget';
  import { places, type Pot } from '../lib/places';
  import { app, open, view } from '../store.svelte';
  import { TYPES } from './Accounts.svelte';
  import Icon, { hue } from './Icon.svelte';
  const all = $derived(places(view.d, app.now).filter((p) => p.pots.length || p.total));
  let opened = $state<string | null>(null);
  /** What the rest of an account is for, when a savings line goes there. */
  const rest = (id: string) => view.d.categories.find((c) => c.kind === 'save' && !c.archived && c.accountId === id)?.name ?? 'Not set aside';
</script>
{#snippet inside(p: Pot)}<span class="ico" style:--k={hue(p.icon)}><Icon name={p.icon} /></span><span class="mid"><b>{p.name}</b></span><span class="num">{money(p.amount)}</span>{/snippet}
{#each all as p (p.account?.id ?? (p.main ? 'main' : 'none'))}
  <h2><span class="ico plain">{#if p.account || p.main}<Icon name={TYPES[p.account?.type ?? 'spending'][1]} />{:else}<CircleHelp size={20} />{/if}</span><b>{p.account?.name ?? (p.main ? 'Bank account' : 'No place yet')}</b><span>{money(p.total)}</span></h2>
  <div class="list">
    {#each p.pots as x (x.id)}
      {#if x.parts}<button class="row" aria-expanded={opened === x.id} onclick={() => { opened = opened === x.id ? null : x.id; }}>{@render inside(x)}<span class="chev" class:up={opened === x.id}><ChevronDown size={18} /></span></button>
        {#if opened === x.id}<div class="parts" transition:slide={{ duration: 220 }}>{#each x.parts as y (y.id)}<button onclick={() => open({ is: 'category', id: y.id })}><span>{y.name}</span><span>{money(y.amount)}</span></button>{/each}</div>{/if}
      {:else if x.categoryId}<button class="row" onclick={() => open({ is: 'place', id: x.id })}>{@render inside(x)}</button>
      {:else}<div class="row">{@render inside(x)}</div>{/if}
    {/each}
    {#if p.account && p.free > 0}<div class="row">{@render inside({ id: 'rest', name: rest(p.account.id), icon: TYPES[p.account.type][1], amount: p.free })}</div>{/if}
  </div>
  {#if p.account && p.free < 0}<p class="short">{money(-p.free)} less in here than these add up to</p>{/if}
{:else}<div class="list"><div class="empty">Plan your pay to see your pots.</div></div>{/each}
<style>
  h2 { display: flex; align-items: center; gap: 10px; margin: 24px 0 8px; padding: 0 16px 0 10px; font-size: 18px; font-weight: 600; letter-spacing: -.01em; } h2 b { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } h2 > span:last-child { white-space: nowrap; } .plain { background: none; color: var(--soft); width: 24px; height: 24px; }
  .chev { display: grid; margin-left: -6px; color: var(--soft); transition: rotate .25s var(--ease); } .up { rotate: 180deg; }
  .parts { padding: 0 16px 8px 68px; } .parts button { display: flex; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; align-items: center; text-align: left; color: var(--soft); } .parts span:last-child { white-space: nowrap; }
  .short { margin: 8px 16px 0; color: var(--bad); font-size: 14px; }
</style>
