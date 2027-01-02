<script lang="ts">
  /** How much of the tax-free limits is used. */
  import { money, rands, showDate } from '../lib/budget';
  import { fillMonthly, landsOn, LIFETIME, paydaysLeft, roomLeft, taxYear, usedLife, usedYear } from '../lib/taxfree';
  import { app, open, view } from '../store.svelte';
  const y = $derived(taxYear(app.now)), used = $derived(usedYear(view.d, app.now)), life = $derived(usedLife(view.d)), room = $derived(roomLeft(view.d, app.now)), over = $derived(Math.max(used - y.limit, life - LIFETIME));
  const from = $derived(view.waiting ? null : view.current), monthly = $derived(from ? fillMonthly(view.d, from) : 0);
</script>
{#if view.d.taxfree}
  <button class="box" onclick={() => open({ is: 'taxfree' })} aria-label="Change what you've put in">
    <span class="top"><b>{over > 0 ? `${money(over)} over the limit` : `${rands(room)} left`}</b><span class="soft">until {showDate(y.end)}</span></span>
    <span class="track" class:hot={over > 0}><i style:width="{Math.min(100, used / y.limit * 100)}%"></i></span>
    <span class="soft">{rands(used)} of {rands(y.limit)} this tax year</span>
    <span class="soft">{rands(life)} of {rands(LIFETIME)} in your life</span>
    {#if over > 0}<span class="bad">SARS takes 40% of anything over it.</span>{:else if monthly && landsOn(view.current) <= y.end}<span>{money(monthly)} {paydaysLeft(view.d, view.current) === 1 ? 'this month' : 'a month'} uses it all.</span>{/if}
  </button>
{:else}<button class="btn quiet" onclick={() => open({ is: 'taxfree' })}>Track my tax-free limit</button>{/if}
<style>
  .box { display: grid; gap: 6px; width: 100%; padding: 16px; border-radius: 20px; background: var(--sunk); text-align: left; font-size: 15px; } .top { display: flex; justify-content: space-between; align-items: baseline; } .top b { font-size: 18px; } .track { position: relative; height: 6px; border-radius: 9px; background: var(--track); margin: 4px 0; } .track i { position: absolute; inset: 0 auto 0 0; border-radius: 9px; background: var(--brand); } .hot i { background: var(--hot); }
</style>
