<script lang="ts">
  /** What was changed lately and what it did. The newest one can be undone while the app stays open. */
  import { showDate } from '../lib/budget';
  import { canUndo, undoLast, view } from '../store.svelte';
  const log = $derived(view.d.log ?? []);
  const when = (at: number) => { const t = new Date(at), p = (n: number) => String(n).padStart(2, '0'); return `${showDate(`${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`)}, ${p(t.getHours())}:${p(t.getMinutes())}`; };
</script>
<div class="list">{#each log as x, i (`${x.at}${i}`)}<div class="row"><span class="mid"><b>{x.text}</b>{#if x.effect}<span>{x.effect}</span>{/if}<small>{when(x.at)}</small></span>{#if !i && canUndo(x.at)}<button class="link" onclick={undoLast}>Undo</button>{/if}</div>{:else}<p class="empty">Nothing yet.</p>{/each}</div>
<style>.list { margin: 0 -14px; background: none; } .row::before { left: 16px !important; } .mid b { white-space: normal !important; } .mid span { display: block; font-size: 15px; } .link { padding: 0 8px; }</style>
