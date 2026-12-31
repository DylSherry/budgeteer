<script lang="ts">
  /** An amount in a form, typed on the app's own keypad. */
  import { money } from '../lib/budget';
  import { open } from '../store.svelte';
  let { label, note = '', value = $bindable(0) }: { label: string; note?: string; value: number } = $props();
</script>
<div class="field"><span aria-hidden="true">{label}</span><button type="button" class="input" class:zero={!value} aria-label="{label}, {money(value)}" onclick={() => open({ is: 'amount', title: label, value, save: (c) => { value = c; } })}>{money(value)}</button>{#if note}<small>{note}</small>{/if}</div>
<style>.zero { color: var(--soft); }</style>
