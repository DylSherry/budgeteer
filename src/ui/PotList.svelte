<script lang="ts">
  /** What the money in one place is for. Groups open up. */
  import { ChevronDown } from '@lucide/svelte';
  import { slide } from 'svelte/transition';
  import { money } from '../lib/budget';
  import type { Pot } from '../lib/places';
  import { open } from '../store.svelte';
  import Icon, { hue } from './Icon.svelte';
  let { pots }: { pots: Pot[] } = $props();
  let opened = $state<string | null>(null);
</script>
{#snippet inside(p: Pot)}<span class="ico" style:--k={hue(p.icon)}><Icon name={p.icon} size={18} /></span><span class="mid"><b>{p.name}</b></span><span class="num" class:bad={p.amount < 0} class:soft={!p.amount}>{money(p.amount)}</span>{/snippet}
{#each pots as x (x.id)}
  {#if x.parts?.length}<button class="row" aria-expanded={opened === x.id} onclick={() => { opened = opened === x.id ? null : x.id; }}>{@render inside(x)}<span class="chev" class:up={opened === x.id}><ChevronDown size={18} /></span></button>
    {#if opened === x.id}<div class="parts" transition:slide={{ duration: 220 }}>{#each x.parts as y (y.id)}<button onclick={() => open({ is: 'category', id: y.id })}><span>{y.name}</span><span>{money(y.amount)}</span></button>{/each}</div>{/if}
  {:else if x.categoryId}<button class="row" onclick={() => open({ is: 'category', id: x.id })}>{@render inside(x)}</button>
  {:else if x.id === 'unplanned'}<button class="row" onclick={() => open({ is: 'flow' })}>{@render inside(x)}</button>
  {:else}<div class="row">{@render inside(x)}</div>{/if}
{/each}
<style>
  .row { min-height: 54px; padding-top: 7px; padding-bottom: 7px; } .ico { width: 34px; height: 34px; border-radius: 11px; } .row .num { font-weight: 500; } .chev { display: grid; margin: 0 -4px 0 -8px; color: var(--soft); transition: rotate .25s var(--ease); } .up { rotate: 180deg; }
  .parts { padding: 0 16px 8px 64px; } .parts button { display: flex; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; align-items: center; text-align: left; color: var(--soft); } .parts span:last-child { white-space: nowrap; }
</style>
