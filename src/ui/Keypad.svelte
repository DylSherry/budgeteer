<script lang="ts">
  import { Delete } from '@lucide/svelte';
  import { money } from '../lib/budget';
  let { value = $bindable(0), label = 'Amount' }: { value: number; label?: string } = $props();
  // svelte-ignore state_referenced_locally
  let text = $state(value ? String(value / 100) : ''), fresh = $state(true);
  function press(k: string) {
    let t = fresh && k !== '<' ? '' : text; fresh = false;
    if (k === '<') t = t.slice(0, -1);
    else if (k === '.') { if (!t.includes('.')) t = (t || '0') + '.'; }
    else if (!/\.\d\d$/.test(t) && t.replace(/\..*/, '').length < (t.includes('.') ? 9 : 8)) t = t === '0' ? k : t + k;
    text = t; value = Math.round((parseFloat(t) || 0) * 100);
  }
  let el: HTMLElement;
  function key(e: KeyboardEvent) {
    // Another panel on top has its own keypad.
    if (el.closest('[inert]')) return;
    if (e.ctrlKey || e.metaKey || (e.target as HTMLElement).matches('input, select')) return;
    if (/^\d$/.test(e.key)) press(e.key); else if (e.key === '.' || e.key === ',') press('.'); else if (e.key === 'Backspace') press('<'); else return;
    e.preventDefault();
  }
  const shown = $derived.by(() => { const dot = text.indexOf('.'); return money(Math.floor(value / 100) * 100) + (dot < 0 ? '' : text.slice(dot)); });
</script>
<svelte:window onkeydown={key} />
<div class="amount" class:zero={!text} role="status" aria-label="{label}: {shown}"><button type="button" tabindex="-1" class:picked={fresh && !!text} onclick={() => { fresh = false; }}>{shown}</button></div>
<div class="keys" bind:this={el}>
  {#each ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '<'] as k (k)}
    <button type="button" onclick={() => press(k)} aria-label={k === '<' ? 'Delete' : k === '.' ? 'Decimal point' : k}>{#if k === '<'}<Delete size={24} />{:else}{k}{/if}</button>
  {/each}
</div>
<style>
  .amount { font-size: 50px; font-weight: 550; letter-spacing: -.03em; text-align: center; padding: 4px 0 14px; line-height: 1.1; transition: color .15s; } .amount button { padding: 0 12px; border-radius: 14px; transition: background .15s; } .amount .picked { background: color-mix(in srgb, var(--brand) 26%, transparent); } .zero { color: var(--soft); }
  .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 14px; }
  .keys button { height: clamp(46px, 6.4dvh, 52px); border-radius: 13px; display: grid; place-items: center; font-size: 25px; font-weight: 450; transition: transform .12s var(--ease), filter .12s; } .keys button:active { transform: scale(.95); background: var(--sunk); }
</style>
