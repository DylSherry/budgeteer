<script lang="ts">
  import { money } from '../lib/budget';
  import { readMoney } from '../lib/statement';
  import { takeHome, TAX_YEAR, type Pay } from '../lib/tax';
  import { app } from '../store.svelte';
  import Keypad from './Keypad.svelte';
  let { income = $bindable(0), pay = $bindable() }: { income: number; pay: Pay | undefined } = $props();
  // svelte-ignore state_referenced_locally
  let before = $state(!!pay || !income), gross = $state(pay?.gross ?? 0), net = $state(income), uif = $state(pay?.uif ?? true), people = $state(pay?.people ?? 0);
  // svelte-ignore state_referenced_locally
  const hasExtras = !!(pay?.retirement || pay?.medical || pay?.people);
  const show = (c?: number) => (c ? String(c / 100) : '');
  // svelte-ignore state_referenced_locally
  let retirement = $state(show(pay?.retirement)), medical = $state(show(pay?.medical));
  const cents = (s: string) => Math.max(0, readMoney(s) ?? 0);
  const p = $derived<Pay>({ gross, retirement: cents(retirement), medical: cents(medical), people, uif }), t = $derived(takeHome(p));
  $effect(() => { income = before ? t.net : net; pay = before && gross ? p : undefined; });
</script>
<div class="seg" role="group" aria-label="Type of amount"><button type="button" aria-pressed={before} onclick={() => { before = true; }}>Before tax</button><button type="button" aria-pressed={!before} onclick={() => { before = false; }}>Take-home</button></div>
{#if before}
  <Keypad bind:value={gross} label="Salary before tax" />
  <dl><div><dt>Income tax (PAYE)</dt><dd>{money(-t.tax, true)}</dd></div><div><dt>UIF</dt><dd>{money(-t.uif, true)}</dd></div>{#if p.retirement}<div><dt>Pension</dt><dd>{money(-p.retirement, true)}</dd></div>{/if}{#if p.medical}<div><dt>Medical aid</dt><dd>{money(-p.medical, true)}</dd></div>{/if}<div class="net"><dt>Take-home</dt><dd aria-live="polite">{money(t.net, true)}</dd></div></dl>
  <details open={hasExtras}><summary>Pension, medical aid and UIF</summary>
    <label class="field"><span>Pension or retirement fund, each month</span><input inputmode="decimal" placeholder="0" bind:value={retirement} /><small>Only what comes off your salary</small></label>
    <label class="field"><span>Medical aid, each month</span><input inputmode="decimal" placeholder="0" bind:value={medical} /><small>Only what comes off your salary</small></label>
    <label class="field"><span>People on the medical aid you pay for</span><select bind:value={people}>{#each [0, 1, 2, 3, 4, 5, 6, 7, 8] as n (n)}<option value={n}>{n}</option>{/each}</select></label>
    <label class="uif"><input type="checkbox" bind:checked={uif} /> I pay UIF</label>
  </details>
  <p class="soft" class:warn={app.now > TAX_YEAR.ends}>{app.now > TAX_YEAR.ends ? `These are the old ${TAX_YEAR.name} tax tables. Check for an app update.` : `SARS ${TAX_YEAR.name} tax tables, under 65, no bonus. Your payslip has the final say.`}</p>
{:else}<p class="soft mid">What lands in your account each month.</p><Keypad bind:value={net} label="Take-home pay" />{/if}
<style>
  dl { margin: 2px 0 6px; } dl div { display: flex; justify-content: space-between; padding: 7px 0; color: var(--soft); } dd { margin: 0; } .net { border-top: 1px solid var(--line); margin-top: 4px; color: var(--ink) !important; font-weight: 650; font-size: 19px; }
  summary { min-height: 44px; display: flex; align-items: center; color: var(--brand); font-weight: 600; cursor: pointer; } summary::after { content: '+'; margin-left: auto; font-size: 22px; font-weight: 400; } details[open] summary::after { content: '\2212'; } .uif { display: flex; align-items: center; gap: 10px; min-height: 44px; } .uif input { width: 22px; height: 22px; accent-color: var(--brand); } .soft { margin: 6px 0 16px; } .mid { text-align: center; }
</style>
