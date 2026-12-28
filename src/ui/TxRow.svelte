<script lang="ts">
  import { counts, hasPot, money, periodAt, type Tx } from '../lib/budget';
  import { open, view } from '../store.svelte';
  import Icon, { hue } from './Icon.svelte';
  let { t, sub = '' }: { t: Tx; sub?: string } = $props();
  const out = $derived(!counts(view.d, periodAt(view.d, t.date), t));
  const c = $derived(view.d.categories.find((x) => x.id === t.categoryId));
</script>
<button class="row k-{c?.kind}" onclick={() => open({ is: 'add', tx: t })}><span class="ico" style:--k={hue(c?.icon ?? 'none')}><Icon name={c?.icon ?? 'none'} /></span><span class="mid"><b>{t.note || c?.name || 'No category'}</b>{#if sub || t.note || !c || hasPot(c) || out}<small>{sub || (c?.name ?? 'Tap to choose a category')}{hasPot(c) ? (t.source === 'use' ? ', from the pot' : ', set aside') : ''}{out ? ', before your balance' : ''}</small>{/if}</span><span class="num">{money(t.amount, true)}</span></button>
