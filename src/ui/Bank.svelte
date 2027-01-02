<script lang="ts">
  /** What should be in the bank, what it's for, and checking it against what's really there. */
  import { ChevronDown, FileUp, Plus, Wallet } from '@lucide/svelte';
  import { money, putTx, summarise, uid } from '../lib/budget';
  import { astray, bankSteps, mainAccount, places } from '../lib/places';
  import { app, close, commit, keep, open, view } from '../store.svelte';
  import Keypad from './Keypad.svelte';
  import PotList from './PotList.svelte';
  import Steps from './Steps.svelte';
  let { check = false }: { check?: boolean } = $props();
  const bank = $derived(places(view.d, app.now)[0]!), steps = $derived(bankSteps(view.d, view.current, summarise(view.d, view.current, app.now))), off = $derived(astray(view.d, app.now));
  // svelte-ignore state_referenced_locally
  let real = $state(Math.max(0, bank.total)), looked = $state(false), how = $state(off !== 0);
  const gap = $derived(real - bank.total), main = $derived(mainAccount(view.d));
  const takeOff = () => { const n = -gap; close(() => commit((d) => putTx(d, { id: uid(), date: app.now, amount: n, categoryId: null, note: 'Missing spending', source: 'quick' }), `${money(n)} taken off your everyday money`)); };
  const addOn = () => { const n = gap; close(() => commit((d) => { d.carried = { ...d.carried, [view.current.start]: (d.carried?.[view.current.start] ?? 0) + n }; }, `${money(n)} added to your everyday money`)); };
</script>
{#if check}
  {#if !looked}<p class="soft center">What your bank app shows now.</p><Keypad bind:value={real} label="Balance" /><button class="btn" onclick={() => { looked = true; }}>Check</button>
  {:else if !gap}<p class="big">It matches</p><p class="soft">Every rand is where the app says it is.</p><button class="btn gap" onclick={() => close()}>Done</button>
  {:else}<p class="big">{money(Math.abs(gap))} {gap < 0 ? 'less' : 'more'}</p><p class="soft">{money(real)} is there. The app expected {money(bank.total)}.</p>
    <p class="why">{gap < 0 ? 'Some spending is probably missing.' : "A payment you ticked may not have gone off yet, or you got extra money."}</p>
    <div class="list picks">{#if gap < 0}<button class="row" onclick={() => close(() => open({ is: 'import' }))}><span class="ico" style:--k="var(--brand)"><FileUp size={20} /></span><span class="mid"><b>Import a statement</b></span></button><button class="row" onclick={() => close(() => { keep((d) => { d.typing = { on: app.now, amount: -gap, categoryId: null, note: '', date: app.now }; }); open({ is: 'add' }); })}><span class="ico" style:--k="var(--brand)"><Plus size={20} /></span><span class="mid"><b>Add what's missing</b></span></button><button class="row" onclick={takeOff}><span class="ico" style:--k="var(--brand)"><Wallet size={20} /></span><span class="mid"><b>Take it off everyday</b></span></button>{:else}<button class="row" onclick={addOn}><span class="ico" style:--k="var(--brand)"><Wallet size={20} /></span><span class="mid"><b>Add it to everyday</b></span></button>{/if}</div>
    <button class="btn quiet" onclick={() => close()}>Leave it for now</button>{/if}
{:else}
  <p class="big">{money(bank.total)}</p><button class="how soft" aria-expanded={how} onclick={() => { how = !how; }}>Should be in it now<i class:up={how}><ChevronDown size={17} /></i></button>
  {#if how}<Steps {steps} total={bank.total} label="In the bank" />{/if}
  {#if off}<p class="err">{money(Math.abs(off))} doesn't add up. Save a backup and report this.</p>{/if}
  <button class="btn gap" onclick={() => open({ is: 'bankcheck' })}>Check it against my bank</button>
  <div class="list picks"><PotList pots={bank.pots} /></div>
  {#if main}<button class="btn bad plain" onclick={() => open({ is: 'editAccount', id: main.id })}>Edit account</button>{/if}
{/if}
<style>
  .big { font-size: 38px; font-weight: 670; letter-spacing: -.03em; line-height: 1.15; } .center { text-align: center; margin-bottom: 8px; } .gap { margin: 16px 0; } .why { margin-top: 12px; } .picks { margin: 14px -4px 16px; background: var(--sunk); } .plain { color: var(--brand); }
  .how { display: inline-flex; align-items: center; gap: 4px; min-height: 44px; } .how i { display: grid; transition: rotate .25s var(--ease); } .how i.up { rotate: 180deg; }
</style>
