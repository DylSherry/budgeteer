<script lang="ts">
  /** One bar per day from payday to payday: what was spent, then what each day left can take. */
  import { addDays, daily, money, rands, showDate } from '../lib/budget';
  import { view } from '../store.svelte';
  const p = $derived(view.period), s = $derived(view.sum), days = $derived(daily(view.d, p)), past = $derived(p.days - s.daysLeft);
  const max = $derived(Math.max(1, s.perDay, ...days));
  let picked = $state<number | null>(null), el: HTMLElement;
  $effect(() => { void p.start; picked = null; });
  const pick = (e: PointerEvent) => { const r = el.getBoundingClientRect(); picked = Math.min(p.days - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * p.days))); };
  const future = (i: number) => i > past || (i === past && !days[i] && s.daysLeft > 0);
  const label = $derived(picked === null ? '' : `${showDate(addDays(p.start, picked), { weekday: 'short', day: 'numeric', month: 'short' })}  ${future(picked) ? `${rands(s.perDay)} to spend` : money(days[picked]!)}`);
</script>
<div class="bars" bind:this={el} role="img" aria-label="Everyday spending per day from {showDate(p.start)} to {showDate(p.end)}" onpointerdown={pick} onpointermove={(e) => { if (e.buttons || e.pointerType === 'mouse') pick(e); }} onpointerleave={() => { picked = null; }} onpointerup={(e) => { if (e.pointerType !== 'mouse') setTimeout(() => { picked = null; }, 1800); }}>
  {#each days as v, i (i)}<i class:future={future(i)} class:on={picked === i} class:today={i === past && s.daysLeft > 0}><b style:height="{Math.max(3, ((future(i) ? s.perDay : v) / max) * 72)}px"></b></i>{/each}
</div>
<div class="ends" aria-live="polite">{#if label}<b>{label}</b>{:else}<span>{showDate(p.start)}</span><span>{showDate(p.end)}</span>{/if}</div>
<style>
  .bars { margin: 14px 8px 0; display: flex; align-items: flex-end; height: 92px; touch-action: pan-y; cursor: crosshair; } i { flex: 1; height: 100%; display: flex; align-items: flex-end; padding: 0 1px 10px; position: relative; } b { width: 100%; border-radius: 3px 3px 1px 1px; background: var(--brand); transition: height .5s var(--ease), background .15s; }
  .future b { background: color-mix(in srgb, var(--brand) 24%, transparent); } .today::after { content: ''; position: absolute; bottom: 0; left: 50%; width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: var(--ink); } .on b { background: var(--ink); }
  .ends { display: flex; justify-content: space-between; color: var(--soft); font-size: 14px; margin: 2px 8px 6px; min-height: 20px; } .ends b { margin: auto; color: var(--ink); font-weight: 550; white-space: pre; }
</style>
