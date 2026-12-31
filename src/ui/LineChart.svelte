<script lang="ts">
  import { dayDiff, rands, showDate, type Point } from '../lib/budget';
  let { points }: { points: Point[] } = $props();
  const W = 340, H = 130, PAD = 8;
  const span = $derived(Math.max(1, dayDiff(points[0]!.date, points.at(-1)!.date))), lo = $derived(Math.min(...points.map((p) => p.value))), hi = $derived(Math.max(...points.map((p) => p.value)));
  const x = (p: Point) => PAD + (dayDiff(points[0]!.date, p.date) / span) * (W - 2 * PAD), y = (p: Point) => H - PAD - ((p.value - lo) / (hi - lo || 1)) * (H - 2 * PAD);
  const path = $derived(points.map((p, i) => `${i ? 'L' : 'M'}${x(p).toFixed(1)} ${y(p).toFixed(1)}`).join(''));
  let at = $state<number | null>(null), svg: SVGSVGElement;
  const pick = (e: PointerEvent) => { const r = svg.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W; at = points.reduce((b, p, i) => (Math.abs(x(p) - px) < Math.abs(x(points[b]!) - px) ? i : b), 0); };
  const dot = $derived(points[at ?? points.length - 1]!);
</script>
<svg viewBox="0 0 {W} {H}" bind:this={svg} role="img" aria-label="Value from {rands(points[0]!.value)} on {showDate(points[0]!.date)} to {rands(points.at(-1)!.value)} on {showDate(points.at(-1)!.date)}" onpointerdown={pick} onpointermove={pick} onpointerleave={() => { at = null; }}>
  <line x1="0" x2={W} y1={H - 1} y2={H - 1} class="base" />
  {#if at !== null}<line x1={x(dot)} x2={x(dot)} y1="0" y2={H} class="cross" />{/if}
  <path d={path} /><circle cx={x(dot)} cy={y(dot)} r="5" />
</svg>
<div class="ends" aria-live="polite">{#if at !== null}<b>{rands(dot.value)}, {showDate(dot.date, { day: 'numeric', month: 'short', year: 'numeric' })}</b>{:else}<span>{showDate(points[0]!.date, { month: 'short', year: 'numeric' })}</span><span>{showDate(points.at(-1)!.date, { month: 'short', year: 'numeric' })}</span>{/if}</div>
<style>
  svg { width: 100%; display: block; touch-action: pan-y; overflow: visible; } path { fill: none; stroke: var(--brand); stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; } circle { fill: var(--brand); stroke: var(--bg); stroke-width: 2; } .base { stroke: var(--line); } .cross { stroke: var(--soft); stroke-width: 1; }
  .ends { color: var(--soft); min-height: 20px; } .ends b { margin: auto; color: var(--ink); font-weight: 550; font-size: 14px; } .ends { display: flex; justify-content: space-between; font-size: 13px; margin-top: 6px; }
</style>
