<script lang="ts">
  import { FileText } from '@lucide/svelte';
  import { addDays, hasPot, isWaiting, money, periodAt, showDate, type Kind } from '../lib/budget';
  import { bring, matchFor } from '../lib/bring';
  import { readBudget, type BudgetLine } from '../lib/budgetfile';
  import { close, commit, view, app } from '../store.svelte';
  import Icon, { hue } from './Icon.svelte';
  import MoneyField from './MoneyField.svelte';
  let lines = $state<BudgetLine[]>([]), income = $state<number | null>(null), usePay = $state(true), replace = $state(true), text = $state(''), error = $state(''), busy = $state(false);
  // Before a first pay, a monthly budget belongs to the plan that starts with it.
  const into = $derived(isWaiting(view.d, app.now) ? periodAt(view.d, addDays(view.current.end, 1)) : view.current);
  const KINDS: Record<Kind, string> = { everyday: 'Everyday', bill: 'Bill', yearly: 'Yearly', goal: 'Saving', save: 'Tax-free or linked saving' };
  async function read(src: Uint8Array | string) {
    busy = true; error = '';
    try { const b = await readBudget(src); if (b) { lines = b.lines; income = b.income; } else error = "Couldn't find a budget in that. It needs a column with names and a column with amounts."; }
    catch { error = "Couldn't read that file. Try an Excel or CSV file, or paste the cells instead."; }
    busy = false;
  }
  const pick = async (e: Event & { currentTarget: HTMLInputElement }) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (!f) return; if (f.size > 1e7) { error = 'That file is too big to be a budget.'; return; } await read(new Uint8Array(await f.arrayBuffer())); };
  const picked = $derived(lines.filter((l) => l.include && l.name.trim())), total = $derived(picked.reduce((n, l) => n + (l.flow ? 0 : l.amount), 0));
  const save = () => { const list = $state.snapshot(picked) as BudgetLine[], pay = usePay ? income : null, all = replace, p = into; close(() => { commit((d) => bring(d, p, list, pay, all), `${list.length} lines added to your plan`); app.tab = 'plan'; }); };
</script>
{#if !lines.length}
  <p>Choose an Excel or CSV file. It's read on your phone and never uploaded.</p>
  <label class="pick"><FileText size={26} /><b>{busy ? 'Reading…' : 'Choose a file'}</b><input class="vh" type="file" accept=".xlsx,.csv,.tsv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} onchange={pick} /></label>
  <label class="field"><span>Or paste the cells</span><textarea rows="4" bind:value={text} placeholder="Rent  5 000"></textarea></label>
  {#if error}<p class="err" role="alert">{error}</p>{/if}
  <button class="btn" disabled={!text.trim() || busy} onclick={() => read(text)}>Use this</button>
{:else}
  <p class="soft">Check each line. You can change all of it later in Plan.</p>
  <div class="rows">{#each lines as l, i (i)}{@const old = matchFor(view.d, l)}
    <div class="item" class:off={!l.include}><label class="box"><input type="checkbox" aria-label="Include {l.name}" bind:checked={l.include} /></label>
      <div class="mid"><div class="top"><span class="i" style:--k={hue(l.icon)}><Icon name={l.icon} size={18} /></span><input class="name" aria-label="Name" maxlength="40" bind:value={l.name} /><b>{l.flow ? "What's left" : money(l.amount)}</b></div>
        {#if l.include}<div class="low"><select aria-label="Type of {l.name}" value={old?.kind ?? l.kind} disabled={!!old} onchange={(e) => { l.kind = e.currentTarget.value as Kind; if (l.kind !== 'save' && l.kind !== 'goal') l.flow = false; if (l.kind === 'yearly' && !l.target) l.target = l.amount * 12; }}>{#each Object.entries(KINDS) as [k, t] (k)}<option value={k}>{t}</option>{/each}</select><small>{[old && old.name !== l.name ? `Updates ${old.name}` : old ? 'Updates yours' : '', l.parts.length ? `With ${l.parts.join(', ')} inside` : '', l.keep ? "Keeps what's left" : ''].filter(Boolean).join('. ')}</small></div>
          {#if hasPot(l) && !old}<MoneyField label={l.kind === 'yearly' ? 'Yearly cost' : 'Target (optional)'} bind:value={l.target} />{/if}{/if}</div></div>{/each}</div>
  <div class="foot">
    {#if income}<label class="chk"><input type="checkbox" bind:checked={usePay} /> Set my take-home pay to {money(income)}</label>{/if}
    <label class="chk"><input type="checkbox" bind:checked={replace} /> Clear the other amounts in my plan</label>
    <button class="btn" disabled={!picked.length} onclick={save}>Add {picked.length} lines, {money(total)}</button>
    <p class="soft center">{into.start > app.now ? `Starts on ${showDate(into.start)}` : 'Starts now'}</p></div>
{/if}
<style>
  .pick { display: flex; flex-direction: column; align-items: center; gap: 10px; margin: 18px 0; padding: 34px 16px; border: 2px dashed var(--soft); border-radius: 18px; cursor: pointer; } .pick:focus-within { border-color: var(--brand); } textarea { width: 100%; }
  .item { display: flex; gap: 12px; padding: 12px 0; border-top: 1px solid var(--line); } .off .mid { opacity: .5; } input[type=checkbox] { width: 24px; height: 24px; flex: none; accent-color: var(--brand); margin: 0; } .box { display: grid; place-items: center; width: 44px; height: 44px; margin: 0 -10px 0 -10px; flex: none; } .mid { flex: 1; min-width: 0; } .top, .low { display: flex; align-items: center; gap: 10px; } .top b { white-space: nowrap; font-weight: 600; } .i { color: var(--k); display: grid; }
  .name { flex: 1; min-width: 0; min-height: 44px; border: 0; background: none; color: var(--ink); font-weight: 550; padding: 0; } .low { margin-bottom: 8px; } select { min-height: 44px; border: 0; border-radius: 22px; background: var(--sunk); color: var(--ink); padding: 0 14px; } small { color: var(--soft); font-size: 14px; line-height: 1.3; }
  .foot { position: sticky; bottom: -20px; background: var(--card); padding: 12px 0 16px; } .chk { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 15px; } .center { text-align: center; margin-top: 8px; }
</style>
