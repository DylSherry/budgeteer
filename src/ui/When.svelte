<script lang="ts">
  /** Today, yesterday, or any other day from the phone's calendar. */
  import { CalendarDays } from '@lucide/svelte';
  import { addDays, showDate } from '../lib/budget';
  import { app } from '../store.svelte';
  let { value = $bindable('') }: { value: string } = $props();
  const near = $derived([['Today', app.now], ['Yesterday', addDays(app.now, -1)]] as const), other = $derived(!!value && !near.some(([, d]) => d === value));
  const label = $derived(showDate(value || app.now, { day: 'numeric', month: 'short', ...(value.slice(0, 4) === app.now.slice(0, 4) || value > addDays(app.now, -200) ? {} : { year: 'numeric' }) }));
</script>
<div class="when" role="group" aria-label="When">
  {#each near as [name, d] (name)}<button type="button" class="chip" aria-pressed={value === d} onclick={() => { value = d; }}>{name}</button>{/each}
  <label class="chip" class:on={other}><CalendarDays size={18} />{other ? label : 'Other'}<input type="date" aria-label="Date" max={app.now} {value} onclick={(e) => { try { e.currentTarget.showPicker(); } catch { /* the phone opens it by itself */ } }} onchange={(e) => { if (e.currentTarget.value) value = e.currentTarget.value; }} /></label>
</div>
<style>
  .when { display: flex; gap: 8px; margin-bottom: 12px; } .chip { flex: 1; justify-content: center; padding: 0 10px; min-height: 44px; white-space: nowrap; } label { position: relative; cursor: pointer; } .on { background: var(--brand); color: var(--on-brand); }
  input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; border: 0; padding: 0; } label:focus-within { outline: 2px solid var(--brand); outline-offset: 2px; }
</style>
