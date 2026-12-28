<script lang="ts">
  /** One bar per day from payday to payday: what was spent, then what each day left can take. */
  import { addDays, daily, money, rands, showDate } from '../lib/budget';
  import { app, view } from '../store.svelte';
  const p = $derived(view.period), s = $derived(view.sum), days = $derived(daily(view.d, p)), past = $derived(p.days - s.daysLeft);
  const max = $derived(Math.max(1, s.perDay, ...days));
  let picked = $state<number | null>(null), el: HTMLElement;
  $effect(() => { void p.start; picked = null; });
  const pick = (e: PointerEvent) => { const r = el.getBoundingClientRect(); picked = Math.min(p.days - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * p.days))); };
  const future = (i: number) => i > past || (i === past && !days[i] && s.daysLeft > 0);
  const label = $derived.by(() => {
    if (picked !== null) { const d = showDate(addDays(p.start, picked), { weekday: 'short', day: 'numeric', month: 'short' }); return future(picked) ? `${d}: ${rands(s.perDay)} to spend` : `${d}: ${money(days[picked]!)} spent`; }
    if (view.history) return 'For looking back. None of it counts against your budget.';
    if (app.viewing !== app.now && !s.daysLeft) return `${rands(s.everydaySpent)} spent of ${rands(s.everydayPlan)}`;
    if (s.left < 0) return `Over by ${rands(-s.left)} with ${s.daysLeft} ${s.daysLeft === 1 ? 'day' : 'days'} to payday`;
    return `${rands(s.perDay)} a day for ${s.daysLeft} ${s.daysLeft === 1 ? 'day' : 'days'}`;
  });
</script>
<p class="label" aria-live="polite">{label}</p>
<div class="bars" bind:this={el} role="img" aria-label="Everyday spending per day from {showDate(p.start)} to {showDate(p.end)}" onpointerdown={pick} onpointermove={(e) => { if (e.buttons || e.pointerType === 'mouse') pick(e); }} onpointerleave={() => { picked = null; }} onpointerup={(e) => { if (e.pointerType !== 'mouse') setTimeout(() => { picked = null; }, 1800); }}>
  {#each days as v, i (i)}<i class:future={future(i)} class:on={picked === i} class:today={i === past && s.daysLeft > 0}><b style:height="{Math.max(3, ((future(i) ? s.perDay : v) / max) * 72)}px"></b></i>{/each}
</div>
<div class="ends"><span>{showDate(p.start)}</span><span>{showDate(p.end)}</span></div>
<style>
  .label { font-size: 17px; margin: 2px 0 18px; }
  .bars { display: flex; align-items: flex-end; height: 92px; touch-action: pan-y; cursor: crosshair; } i { flex: 1; height: 100%; display: flex; align-items: flex-end; padding: 0 1px 10px; position: relative; } b { width: 100%; border-radius: 3px 3px 1px 1px; background: var(--brand); transition: height .5s var(--ease), background .15s; }
  .future b { background: color-mix(in srgb, var(--brand) 24%, transparent); } .today::after { content: ''; position: absolute; bottom: 0; left: 50%; width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: var(--ink); } .on b { background: var(--ink); }
  .ends { display: flex; justify-content: space-between; color: var(--soft); font-size: 13px; margin-top: 2px; }
</style>
