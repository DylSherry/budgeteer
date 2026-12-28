<script lang="ts">
  import { fade, fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { onMount, type Snippet } from 'svelte';
  import { X } from '@lucide/svelte';
  import { close } from '../store.svelte';
  let { title, top, full = false, children }: { title: string; top: boolean; full?: boolean; children: Snippet } = $props();
  let el: HTMLElement, from = 0, y = $state(0), dragging = $state(false), at = 0;
  onMount(() => { const back = document.activeElement as HTMLElement | null; el.focus({ preventScroll: true }); return () => back?.focus?.({ preventScroll: true }); });
  const down = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button')) return; dragging = true; from = e.clientY; at = e.timeStamp; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => { if (dragging) y = Math.max(0, e.clientY - from); };
  const up = (e: PointerEvent) => { if (!dragging) return; dragging = false; if (y > 110 || (y > 24 && y / (e.timeStamp - at) > 0.6)) close(); else y = 0; };
</script>
<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && top) close(); }} />
<div class="wrap" inert={!top}>
  <div class="dim" transition:fade={{ duration: 200 }} onclick={() => close()} aria-hidden="true"></div>
  <div class="sheet" class:mat={!full} class:full class:dragging bind:this={el} style:translate="0 {y}px" role="dialog" aria-modal="true" aria-label={title} tabindex="-1" transition:fly={{ y: 500, duration: 300, easing: cubicOut }}>
    <div class="head" role="presentation" onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}><i></i><h2>{title}</h2><button class="icon-btn" onclick={() => close()} aria-label="Close"><X size={22} /></button></div>
    <div class="body">{@render children()}</div>
  </div>
</div>
<style>
  .wrap { position: fixed; inset: 0; z-index: 20; display: flex; align-items: flex-end; justify-content: center; } .dim { position: absolute; inset: 0; background: rgb(0 0 0 / .32); }
  .sheet { position: relative; width: calc(100% - 16px); max-width: 544px; margin-bottom: calc(env(safe-area-inset-bottom) + 8px); max-height: calc(100dvh - env(safe-area-inset-top) - 44px); border-radius: 36px; display: flex; flex-direction: column; outline: 0; transition: translate .3s var(--ease); } .dragging { transition: none; } .full { width: 100%; max-width: 560px; margin: 0; background: var(--card); border-radius: 30px 30px 0 0; height: 100dvh; max-height: calc(100dvh - env(safe-area-inset-top) - 28px); } .mat { background: light-dark(rgb(250 250 252 / .8), rgb(36 36 40 / .8)); }
  .head { touch-action: none; display: flex; align-items: center; justify-content: space-between; padding: 20px 10px 6px 24px; flex: none; position: relative; cursor: grab; } .head i { position: absolute; top: 8px; left: 50%; width: 36px; height: 4px; margin-left: -18px; border-radius: 2px; background: var(--sunk); } h2 { font-size: 20px; letter-spacing: -.01em; }
  .body { overflow-y: auto; overscroll-behavior: contain; padding: 6px 20px 20px; }
</style>
