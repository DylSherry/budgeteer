<script lang="ts">
  import { onMount } from 'svelte';
  import { Fingerprint, LockKeyhole } from '@lucide/svelte';
  import * as vault from '../lib/vault';
  import { app, enter, open, start } from '../store.svelte';
  let passcode = $state(''), busy = $state(false), error = $state('');
  async function go(f: () => Promise<Parameters<typeof enter>[0]>, quiet = false) { if (busy) return; busy = !quiet; error = ''; try { enter(await f()); } catch (e) { const x = e as Error; error = x instanceof vault.WrongPasscode ? "That's not the right passcode." : x.name === 'NotAllowedError' || x.name === 'AbortError' ? '' : x.name === 'OperationError' ? "Fingerprint unlock didn't work. Use your passcode." : x.message; } if (!quiet) busy = false; }
  const bio = () => go(vault.unlockWithBio, true);
  const back = () => { if (app.bio && !document.hidden) bio(); };
  onMount(() => { if (app.askBio) back(); document.addEventListener('visibilitychange', back); return () => { document.removeEventListener('visibilitychange', back); vault.cancelBio(); }; });
  const forgot = () => open({ is: 'confirm', title: 'Forgot your passcode?', body: "It can't be recovered. You can erase this budget and start again, or restore a backup if you know its passcode.", action: 'Erase and start again', danger: true, run: async () => { await vault.erase(); await start(); } });
</script>
<main><LockKeyhole size={34} /><h1>Budgeteer is locked</h1>
  <form onsubmit={(e) => { e.preventDefault(); const p = passcode; passcode = ''; vault.cancelBio(); go(() => vault.unlock(p)); }}><input class="input" type="password" placeholder="Passcode" aria-label="Passcode" autocomplete="current-password" bind:value={passcode} />{#if error}<p class="err" role="alert">{error}</p>{/if}<button class="btn" disabled={!passcode || busy}>{busy ? 'Unlocking…' : 'Unlock'}</button></form>
  {#if app.bio}<button class="btn quiet" disabled={busy} onclick={bio}><Fingerprint size={20} /> Use fingerprint</button>{/if}
  <button class="link" onclick={forgot}>Forgot passcode</button></main>
<style>main { max-width: 400px; min-height: 100dvh; margin: 0 auto; padding: 24px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; color: var(--brand); } h1 { color: var(--ink); font-size: 24px; letter-spacing: -.02em; margin-bottom: 10px; } form { width: 100%; display: grid; gap: 12px; color: var(--ink); } .input { background: var(--card); } .err { margin: 0; }</style>
