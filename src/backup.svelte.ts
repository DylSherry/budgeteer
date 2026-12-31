/** Saves an encrypted copy of the budget as a file. */
import { today, type Data } from './lib/budget';
import * as vault from './lib/vault';
import { commit, saved, toast, view } from './store.svelte';

let busy = false;
export async function makeBackup() {
  if (busy) return; busy = true;
  try {
    await saved(); const text = await vault.backup($state.snapshot(view.d) as Data), name = `budgeteer-backup-${today()}.txt`, file = new File([text], name, { type: 'text/plain' });
    const ios = (navigator as { standalone?: boolean }).standalone === true;
    if (ios && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const url = URL.createObjectURL(file), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); }
    commit((d) => { d.lastBackup = today(); delete d.backupDue; }); toast(ios ? 'Backup shared' : 'Backup saved to your downloads');
  } catch (e) { if ((e as Error).name !== 'AbortError') toast("The backup couldn't be saved. Try again."); } finally { busy = false; }
}
