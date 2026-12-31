<script lang="ts">
  /** Arrows to move between months, with the dates in between. */
  import { ChevronLeft, ChevronRight } from '@lucide/svelte';
  import { addDays, showDate } from '../lib/budget';
  import { app, view } from '../store.svelte';
  let { quiet = false, title = false }: { /** Leaves out this month's dates. */ quiet?: boolean; title?: boolean } = $props();
  const p = $derived(view.period), oldest = $derived(view.d.txs.reduce((m, t) => (t.date < m ? t.date : m), app.now));
</script>
<div class="when"><button class="icon-btn" aria-label="Previous month" disabled={p.start <= oldest} onclick={() => { app.viewing = addDays(p.start, -1); }}><ChevronLeft size={21} /></button>
  <svelte:element this={title ? 'h1' : 'span'} class:vh={quiet && view.isNow} class="dates">{showDate(p.start)} to {showDate(p.end)}</svelte:element>
  {#if !view.isNow}<button class="icon-btn" aria-label="Next month" onclick={() => { app.viewing = addDays(p.end, 1); if (view.isNow) app.viewing = app.now; }}><ChevronRight size={21} /></button>{#if !quiet}<button class="link now" onclick={() => { app.viewing = app.now; }}>Back to now</button>{/if}{/if}</div>
<style>
  .when { width: 100%; } .now { margin-left: auto; font-size: 15px; }
  .when { display: flex; align-items: center; } .dates:not(.vh) { font-size: 16px !important; letter-spacing: 0 !important; font-weight: 500; margin: 0 !important; } .icon-btn:disabled { display: none; } .icon-btn:disabled + .dates { padding-left: 16px; }
</style>
