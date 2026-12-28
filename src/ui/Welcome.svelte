<script lang="ts">
  import { Plus } from '@lucide/svelte';
  import { comingPaydays, emptyData, setFirstPay, showDate, periodOf, today, uid, type AccountType } from '../lib/budget';
  import { STARTERS } from '../lib/sample';
  import * as vault from '../lib/vault';
  import { inIosBrowser } from '../pwa';
  import { app, enter, startDemo } from '../store.svelte';
  import Icon from './Icon.svelte';
  import Pay from './Pay.svelte';
  import NewPasscode from './NewPasscode.svelte';
  let step = $state<'hello' | 'pay' | 'cats' | 'pass' | 'restore'>('hello'), income = $state(0), pay = $state<import('../lib/tax').Pay>(), payday = $state(25), first = $state(''), passcode = $state(''), ok = $state(false), busy = $state(false), error = $state(''), text = $state(''), fileName = $state('');
  let chosen = $state(['Rent', 'Phone and data', 'Groceries', 'Transport', 'Eating out', 'Fun']);
  const ACCOUNTS: { name: string; type: AccountType; icon: string }[] = [{ name: 'Savings account', type: 'savings', icon: 'piggy' }, { name: 'Tax-free savings', type: 'taxfree', icon: 'shield' }, { name: 'Unit trust', type: 'investment', icon: 'growth' }];
  let accounts = $state(ACCOUNTS.map((a) => a.name));
  const flip = (l: string[], n: string) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n]);
  async function finish(e: Event) {
    e.preventDefault(); busy = true; error = '';
    const now = today(), d = emptyData(now); d.payday = payday;
    d.categories = STARTERS.filter((s) => chosen.includes(s.name)).map((s) => ({ id: uid(), ...s }));
    for (const a of ACCOUNTS.filter((x) => accounts.includes(x.name))) { const id = uid(); d.accounts.push({ id, name: a.name, type: a.type, entries: [] }); d.categories.push({ id: uid(), name: a.name, icon: a.icon, kind: 'save', accountId: id }); }
    d.plans[periodOf(now, payday).start] = { income, alloc: {}, ...(pay ? { pay: $state.snapshot(pay) } : {}) };
    if (first) setFirstPay(d, comingPaydays(payday, now).find((x) => x.slice(0, 7) === first)!, now);
    try { await vault.create(passcode, d); enter(d); app.tab = 'plan'; } catch { error = "Couldn't save on this phone. Check your free space, or turn off private browsing."; }
    passcode = ''; busy = false;
  }
  async function restore(e: Event) { e.preventDefault(); busy = true; error = ''; try { enter(await vault.restore(text, passcode)); } catch (x) { error = x instanceof vault.WrongPasscode ? "That passcode doesn't open this backup." : (x as Error).message; } busy = false; }
</script>
<main>
  {#if step === 'hello'}
    <div class="hi"><div class="art" aria-hidden="true">{#each [40, 22, 66, 14, 50, 30, 18, 44, 24, 24, 24, 24, 24, 24, 24, 24] as h, i (i)}<i class:f={i > 7} style:height="{h * 1.5}px"></i>{/each}</div><h1>Know what you can spend until payday</h1><p class="soft">Your budget is encrypted and stays on this phone.</p></div>
    {#if inIosBrowser()}<p class="tip">On iPhone, first add this to your Home Screen from the Share menu and open it there. Data you enter here won't carry over.</p>{/if}
    <div class="stack"><button class="btn" onclick={() => { step = 'pay'; }}>Set up my budget</button><button class="btn quiet" onclick={startDemo}>Look around with sample data</button><button class="link mid" onclick={() => { step = 'restore'; }}>Restore a backup</button></div>
  {:else if step === 'pay'}
    <h1>What do you get paid each month?</h1><p class="soft">Enter your salary before tax and Budgeteer works out the rest.</p><Pay bind:income bind:pay />
    <label class="field"><span>Payday</span><select bind:value={payday} onchange={() => { first = ''; }}>{#each Array.from({ length: 31 }, (_, i) => i + 1) as n (n)}<option value={n}>{n === 31 ? 'Last day of the month' : n}</option>{/each}</select></label>
    <label class="field"><span>First payday</span><select bind:value={first}><option value="">I already get paid</option>{#each comingPaydays(payday, today()) as p (p)}<option value={p.slice(0, 7)}>{showDate(p, { day: 'numeric', month: 'long' })}</option>{/each}</select></label>
    <button class="btn" disabled={!income} onclick={() => { step = 'cats'; }}>Next</button><button class="btn quiet back" onclick={() => { step = 'hello'; }}>Back</button>
  {:else if step === 'cats'}
    <h1>Where does it go?</h1><p class="soft">Tap what applies. You can add your own later.</p>
    <h2>Spending</h2><div class="chips">{#each STARTERS as s (s.name)}<button class="chip" aria-pressed={chosen.includes(s.name)} onclick={() => { chosen = flip(chosen, s.name); }}><Icon name={s.icon} size={17} />{s.name}</button>{/each}</div>
    <h2>Savings and investments</h2><p class="soft" style:margin-bottom="10px">A savings pot inside your bank app counts as its own account.</p><div class="chips">{#each ACCOUNTS as a (a.name)}<button class="chip" aria-pressed={accounts.includes(a.name)} onclick={() => { accounts = flip(accounts, a.name); }}><Icon name={a.icon} size={17} />{a.name}</button>{/each}</div>
    <button class="btn" style:margin-top="28px" onclick={() => { step = 'pass'; }}>Next</button><button class="btn quiet back" onclick={() => { step = 'pay'; }}>Back</button>
  {:else if step === 'pass'}
    <h1>Lock it with a passcode</h1><p class="soft">Nobody can reset this for you. If you forget it, the budget can't be opened.</p>
    <form onsubmit={finish}><NewPasscode bind:value={passcode} bind:ok />{#if error}<p class="err" role="alert">{error}</p>{/if}<button class="btn" disabled={!ok || busy}>{busy ? 'Locking…' : 'Create budget'}</button></form><button class="btn quiet back" onclick={() => { step = 'cats'; }}>Back</button>
  {:else}
    <h1>Restore a backup</h1>
    <form onsubmit={restore}><label class="btn quiet" style:margin="16px 0"><Plus size={18} /> {fileName || 'Choose backup file'}<input type="file" class="vh" accept=".txt,text/plain" onchange={async (e) => { const f = e.currentTarget.files?.[0]; if (f) { fileName = f.name; text = await f.text(); } }} /></label><label class="field"><span>Passcode for that backup</span><input type="password" autocomplete="current-password" bind:value={passcode} /></label>{#if error}<p class="err" role="alert">{error}</p>{/if}<button class="btn" disabled={!text || !passcode || busy}>{busy ? 'Opening…' : 'Restore'}</button></form><button class="btn quiet back" onclick={() => { step = 'hello'; error = ''; passcode = ''; }}>Back</button>
  {/if}
</main>
<style>
  main { max-width: 480px; min-height: 100dvh; margin: 0 auto; padding: calc(env(safe-area-inset-top) + 32px) 20px calc(env(safe-area-inset-bottom) + 24px); display: flex; flex-direction: column; } h1 { font-size: 30px; line-height: 1.12; letter-spacing: -.03em; margin-bottom: 8px; } main > .soft { margin-bottom: 22px; font-size: 16px; } h2 { font-size: 16px; margin: 14px 0 10px; } .hi { flex: 1; display: flex; flex-direction: column; justify-content: center; padding-bottom: 32px; } .hi h1 { font-size: 40px; } .hi .soft { font-size: 17px; } .art { display: flex; align-items: flex-end; gap: 5px; height: 110px; margin-bottom: 36px; } .art i { flex: 1; border-radius: 5px 5px 2px 2px; background: var(--brand); } .art .f { background: color-mix(in srgb, var(--brand) 24%, transparent); } .back { margin-top: 10px; background: none; } .mid { justify-content: center; } .tip { background: var(--tint); padding: 14px 16px; border-radius: 14px; margin-bottom: 16px; } .chip[aria-pressed=false] { background: var(--card); }
</style>
