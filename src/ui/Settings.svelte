<script lang="ts">
  import { onMount } from 'svelte';
  import { comingPaydays, firstPay, isWaiting, setBalance, setFirstPay, setPayday, showDate, today } from '../lib/budget';
  import * as vault from '../lib/vault';
  import { findUpdate, installUpdate, shareApp, VERSION } from '../pwa';
  import { app, close, commit, leaveDemo, lockNow, open, saved, start, toast, view } from '../store.svelte';
  const FIREFOX = /firefox/i.test(navigator.userAgent), SWITCH = `${FIREFOX ? 'Firefox' : 'This browser'} can't open encrypted data with a fingerprint on this phone. Chrome or Samsung Internet should. To move, save a backup here and restore it there.`;
  let canBio = $state(false), bio = $state(vault.isBioOn()), busy = $state(''), update = $state<string | null>(null);
  const waiting = $derived(!!app.data && isWaiting(app.data, app.now)), paydays = $derived(app.data ? comingPaydays(app.data.payday, app.now) : []);
  function chooseFirst(date: string) {
    commit((d) => setFirstPay(d, date || null, app.now));
    if (date) open({ is: 'amount', title: `Money until ${showDate(date)}`, hint: "What's in your account right now. Anything you've already spent is already out of it.", value: view.sum.plan.income, save: (c) => commit((d) => setBalance(d, view.current, c, app.now)) });
  }
  onMount(async () => { canBio = await vault.bioAvailable(); });
  const run = async (what: string, f: () => Promise<void>) => { if (busy) return; busy = what; try { await f(); } catch (e) { const x = e as Error; if (x.name !== 'AbortError') toast(x.name === 'NotAllowedError' ? 'Cancelled.' : x.message); } busy = ''; };
  let bioNote = $state('');
  async function toggleBio() {
    if (busy) return; busy = 'bio'; bioNote = '';
    // Some browsers never answer, so stop waiting after a while.
    const giveUp = setTimeout(() => { vault.cancelBio(); busy = ''; bioNote = SWITCH; }, 70_000);
    try { if (bio) { await saved(); await vault.turnOffBio(); } else await vault.turnOnBio(); }
    catch (e) { const x = e as Error; bioNote = x instanceof vault.NoSecret || x.name === 'NotSupportedError' ? SWITCH : `It didn't turn on (${x.name}). Try again, or use your passcode. ${FIREFOX ? SWITCH : ''}`; }
    clearTimeout(giveUp); bio = vault.isBioOn(); busy = '';
  }
  const makeBackup = () => run('backup', async () => {
    await saved(); const text = await vault.backup($state.snapshot(view.d) as typeof view.d), name = `budgeteer-backup-${today()}.txt`, file = new File([text], name, { type: 'text/plain' });
    const ios = (navigator as { standalone?: boolean }).standalone === true;
    if (ios && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); }
    commit((d) => { d.lastBackup = app.now; }); toast(ios ? 'Backup shared' : 'Backup saved to your downloads');
  });
  const check = () => run('update', async () => { if (update) { await saved(); await installUpdate(); } update = await findUpdate(); if (!update) toast('You have the latest version'); });
  const share = async () => { const r = await shareApp('Budgeteer'); if (r === 'copied') toast('Link copied'); if (r === 'failed') toast("Couldn't share the link"); };
  const erase = () => open({ is: 'confirm', title: 'Erase everything?', body: 'This deletes your budget from this phone for good. Only a backup file can bring it back.', action: 'Erase everything', danger: true, run: async () => { await saved(); await vault.erase(); history.back(); app.data = null; app.sheets.length = 0; await start(); } });
</script>
{#if app.demo}
  <p>You're looking at sample data. Security and backup settings appear once you set up your own budget.</p><button class="btn" style:margin="16px 0 28px" onclick={leaveDemo}>Set up my budget</button>
{:else}
  <h3>Budget</h3>
  <label class="set"><span>Payday<small>Your budget starts over on this day</small></span><select value={view.d.payday} onchange={(e) => { const n = +e.currentTarget.value; commit((d) => setPayday(d, n, app.now)); }}>{#each Array.from({ length: 31 }, (_, i) => i + 1) as n (n)}<option value={n}>{n === 31 ? 'Last day' : n}</option>{/each}</select></label>
  <label class="set"><span>First payday<small>If you haven't been paid yet</small></span><select value={waiting ? firstPay(view.d) : ''} onchange={(e) => chooseFirst(e.currentTarget.value)}><option value="">Already paid</option>{#each paydays as p (p)}<option value={p}>{showDate(p)}</option>{/each}</select></label>
  <h3>Security</h3>
  {#if canBio || bio}<button class="set" role="switch" aria-checked={bio} disabled={!!busy} onclick={toggleBio}><span>Fingerprint unlock<small>{busy === 'bio' ? 'Waiting for your phone…' : 'Your passcode always works too'}</small></span><i class="sw" class:on={bio}></i></button>{#if bioNote}<p class="err" role="alert" style:margin-top="12px">{bioNote}</p>{/if}{/if}
  <label class="set"><span>Lock after</span><select value={view.d.lockMinutes} onchange={(e) => { const n = +e.currentTarget.value; commit((d) => { d.lockMinutes = n; }); }}>{#each [1, 2, 5, 15] as n (n)}<option value={n}>{n} {n === 1 ? 'minute' : 'minutes'}</option>{/each}</select></label>
  <button class="set" onclick={() => open({ is: 'passcode' })}>Change passcode</button><button class="set" onclick={() => { close(() => lockNow(true)); }}>Lock now</button>
  <h3>Backup</h3>
  <p class="soft">{view.d.lastBackup ? `Last backup ${showDate(view.d.lastBackup, { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'No backup yet.'} The file is encrypted and opens with your passcode. Keep a copy somewhere other than this phone.</p>
  <button class="btn quiet" style:margin="14px 0 4px" disabled={!!busy} onclick={makeBackup}>Save a backup</button>
{/if}
<h3>App</h3>
<button class="set" onclick={share}><span>Share the app<small>Only the link, never your data</small></span></button>
<button class="set" disabled={!!busy} onclick={check}>{busy === 'update' ? 'Checking…' : update ? `Update to ${update}` : 'Check for updates'}</button>
{#if !app.demo}<button class="set bad" onclick={erase}>Erase everything</button>{/if}
<p class="ver">Version {VERSION}</p>
<style>
  h3 { margin: 26px 0 4px; font-size: 15px; color: var(--soft); } h3:first-child { margin-top: 6px; } .set { display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; min-height: 56px; border-bottom: 1px solid var(--line); font-weight: 500; } .set small { display: block; color: var(--soft); font-size: 14px; font-weight: 400; } select { min-height: 44px; border: 0; background: none; text-align: right; color: var(--brand); font-weight: 600; } option { color: CanvasText; background: Canvas; }
  .sw { width: 50px; height: 30px; border-radius: 15px; background: var(--sunk); position: relative; transition: background .2s; flex: none; } .sw::after { content: ''; position: absolute; top: 3px; left: 3px; width: 24px; height: 24px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / .3); transition: translate .25s var(--ease); } .sw.on { background: var(--brand); } .sw.on::after { translate: 20px 0; } .ver { text-align: center; color: var(--soft); font-size: 14px; margin-top: 28px; }
</style>
