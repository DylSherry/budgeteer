<script lang="ts">
  import * as vault from '../lib/vault';
  import { close, toast } from '../store.svelte';
  import PassInput from './PassInput.svelte';
  import NewPasscode from './NewPasscode.svelte';
  let now = $state(''), next = $state(''), ok = $state(false), busy = $state(false), error = $state('');
  async function go(e: Event) { e.preventDefault(); busy = true; error = ''; try { await vault.checkPasscode(now); await vault.changePasscode(next); close(() => toast('Passcode changed. Make a new backup.')); } catch (x) { error = x instanceof vault.WrongPasscode ? "That's not your current passcode." : "Couldn't change it. Try again."; } busy = false; }
</script>
<form onsubmit={go}><div class="field"><span>Current passcode</span><PassInput label="Current passcode" bind:value={now} /></div><NewPasscode bind:value={next} bind:ok />{#if error}<p class="err" role="alert">{error}</p>{/if}<p class="soft" style:margin-bottom="14px">Older backups still open with the old passcode.</p><button class="btn" disabled={!ok || !now || busy}>{busy ? 'Changing…' : 'Change passcode'}</button></form>
