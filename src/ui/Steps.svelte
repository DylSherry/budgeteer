<script lang="ts">
  /** Shows how a number was worked out, one line for each part of it. */
  import { slide } from 'svelte/transition';
  import { money } from '../lib/budget';
  import type { Step } from '../lib/places';
  let { steps, total, label }: { steps: Step[]; total: number; label: string } = $props();
</script>
<dl transition:slide={{ duration: 220 }}>{#each steps as s, i (s.text)}<div><dt>{s.text}</dt><dd>{i && s.amount > 0 ? '+' : ''}{money(s.amount)}</dd></div>{/each}<div class="sum"><dt>{label}</dt><dd>{money(total)}</dd></div></dl>
<style>dl { margin: 10px 0 6px; padding: 8px 16px; border-radius: 18px; background: var(--sunk); font-size: 15px; text-align: left; } div { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; color: var(--soft); } dd { margin: 0; white-space: nowrap; } .sum { border-top: 1px solid var(--line); margin-top: 4px; padding-top: 10px; color: var(--ink); font-weight: 600; }</style>
