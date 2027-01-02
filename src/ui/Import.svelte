<script lang="ts">
  import { untrack } from 'svelte';
  import { flip } from 'svelte/animate';
  import { FileText } from '@lucide/svelte';
  import { counts, hasPot, inPeriod, isImported, money, payFrom, periodAt, putTx, removeTx, showDate, uid } from '../lib/budget';
  import { merchant, NeedsPassword, parseCsv, parsePdf, review, type Review } from '../lib/statement';
  import Icon, { hue } from './Icon.svelte';
  import { app, close, commit, keep, open, toast, view } from '../store.svelte';
  let rows = $state<Review[]>(pickUp()), busy = $state(false), error = $state(''), file = $state<File | null>(null), locked = $state(false), password = $state(''), replace = $state(true);
  /** Carries on with a statement that was still being sorted. */
  function pickUp(): Review[] {
    const refs = new Set(view.d.txs.map((t) => t.ref)), live = new Set(view.d.categories.filter((c) => !c.archived).map((c) => c.id));
    return ($state.snapshot(view.d.draft) as Review[] | undefined ?? []).map((r) => ({ ...r, categoryId: r.categoryId && live.has(r.categoryId) ? r.categoryId : null, ...(refs.has(r.ref) ? { include: false, why: 'imported' as const } : {}) }));
  }
  // Every choice is saved as it's made, so closing or locking loses nothing.
  $effect(() => { const now = $state.snapshot(rows) as Review[]; if (now.length) untrack(() => { if (app.data && JSON.stringify(now) !== JSON.stringify(app.data.draft)) keep((d) => { d.draft = now; }); }); });
  const discard = () => close(() => commit((d) => { delete d.draft; }, 'Import discarded'));
  // A shared statement joins one that's still being sorted.
  $effect(() => { const f = app.shared; if (f) untrack(() => { app.shared = null; file = f; locked = false; password = ''; void read(); }); });
  async function read() {
    if (!file) return; busy = true; error = '';
    try {
      if (file.size > 20e6) throw new Error('big');
      const bytes = new Uint8Array(await file.arrayBuffer()), pdf = String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-';
      const found = pdf ? await parsePdf(bytes, password || undefined) : parseCsv(new TextDecoder().decode(bytes));
      locked = false; password = '';
      if (!found.length) error = "Couldn't find any transactions in that file. Try a PDF or CSV statement straight from your bank.";
      else { const old = $state.snapshot(rows) as Review[]; rows = [...old, ...review(view.d, found).filter((r) => !old.some((o) => o.ref === r.ref))]; }
    } catch (e) { if (e instanceof NeedsPassword) { if (locked) error = "That password didn't open the file."; locked = true; } else error = "Couldn't read that file. Try a PDF or CSV statement straight from your bank."; }
    if (error && rows.length) toast(error);
    busy = false;
  }
  const picked = $derived(rows.filter((r) => r.include)), WHY = { imported: 'Already imported', added: 'Looks already added', in: 'Money in', '': '' };
  // Totals typed in by hand for the same month and category would count the same money twice.
  const totals = $derived.by(() => { const keys = new Set(picked.map((r) => `${periodAt(view.d, r.date).start}|${r.categoryId}`)); return view.d.txs.filter((t) => t.source === 'total' && keys.has(`${periodAt(view.d, t.date).start}|${t.categoryId}`)); });
  const before = $derived(picked.filter((r) => { const p = periodAt(view.d, r.date); return p.end < view.current.start || !counts(view.d, p, r); }));
  // What still needs you comes first, then what's ready, then what's left out.
  const parts = $derived.by(() => {
    const all = rows.map((r, i) => ({ r, i })).sort((a, b) => (a.r.date < b.r.date ? 1 : a.r.date > b.r.date ? -1 : a.i - b.i)), need = all.filter(({ r }) => r.include && !r.categoryId), ready = all.filter(({ r }) => r.include && r.categoryId), out = all.filter(({ r }) => !r.include);
    return [...(need.length ? [{ key: 'need', head: `${need.length} ${need.length === 1 ? 'needs' : 'need'} a category` }, ...need.map((x) => ({ key: `${x.i}`, ...x }))] : []), ...(ready.length ? [{ key: 'ready', head: `${ready.length} ready` }, ...ready.map((x) => ({ key: `${x.i}`, ...x }))] : []), ...(out.length ? [{ key: 'out', head: `${out.length} left out` }, ...out.map((x) => ({ key: `${x.i}`, ...x }))] : [])] as { key: string; head?: string; r?: Review; i?: number }[];
  });
  const iconOf = (id: string | null) => view.d.categories.find((c) => c.id === id);
  let at = $state(-1), skipped: number[] = [];
  const waiting = () => parts.filter((x) => x.r && x.r.include && !x.r.categoryId && x.i !== at && !skipped.includes(x.i!));
  /** Goes straight on to the next one without a category, until there are none. */
  const onward = (on: boolean) => { const next = on ? waiting()[0] : undefined; if (next) at = next.i!; else close(); };
  function sort(i: number) {
    at = i; skipped = [];
    open({ is: 'choose', item: () => { const r = rows[at]; return r && { title: r.desc, note: `${money(Math.abs(r.amount))} on ${showDate(r.date)}`, value: r.categoryId, more: waiting().length }; },
      pick: (id) => { const r = rows[at]!, first = !r.categoryId; const n = choose(r, id); if (n) toast(`Also applied to ${n} other${n === 1 ? '' : 's'}`); onward(first && !!id); }, skip: () => { skipped.push(at); onward(true); } });
  }
  /** Sets the category here and on the same shop's rows that have none. Returns how many others changed. */
  function choose(r: Review, id: string | null) { r.categoryId = id; const m = merchant(r.desc); let n = 0; if (m && id) for (const o of rows) if (o !== r && !o.categoryId && merchant(o.desc) === m) { o.categoryId = id; if (o.include) n++; } return n; }
  function add() {
    const list = $state.snapshot(picked), older = !!list.length && !list.some((r) => inPeriod(r, view.period)), to = older ? periodAt(view.d, list[0]!.date) : null, old = replace ? totals.map((t) => t.id) : [];
    close(() => commit((d) => {
      delete d.draft; if (!d.txs.some(isImported)) d.backupDue = true;
      old.forEach((id) => removeTx(d, id));
      for (const r of list) { const goal = r.amount > 0 && hasPot(d.categories.find((c) => c.id === r.categoryId)); (goal ? payFrom : putTx)(d, { id: uid(), date: r.date, amount: r.amount, categoryId: r.categoryId, note: r.desc.slice(0, 80), source: r.amount < 0 && d.categories.find((c) => c.id === r.categoryId)?.kind === 'save' ? 'back' : 'import', ref: r.ref }); const m = merchant(r.desc); if (r.categoryId && m) d.rules[m] = r.categoryId; }
      if (to) app.viewing = to.start;
      app.tab = 'spending';
    }, to ? `${list.length} added, ${showDate(to.start)} to ${showDate(to.end)}` : `${list.length} added`));
  }
</script>
{#if !rows.length || locked}
  <p>Choose a PDF or CSV statement. It's read on your phone and never uploaded.</p>
  <label class="pick"><FileText size={26} /><b>{busy ? 'Reading…' : file ? file.name : 'Choose a file'}</b><input class="vh" type="file" accept=".pdf,.csv,application/pdf,text/csv" disabled={busy} onchange={(e) => { file = e.currentTarget.files?.[0] ?? null; e.currentTarget.value = ''; locked = false; password = ''; read(); }} /></label>
  {#if error}<p class="err" role="alert">{error}</p>{/if}
  {#if locked}<form onsubmit={(e) => { e.preventDefault(); read(); }}><label class="field"><span>Password for this PDF</span><input type="password" autocomplete="off" bind:value={password} /><small>Your bank sets this. It isn't saved.</small></label><button class="btn" disabled={!password || busy}>Open</button></form>{/if}
{:else}
  <div class="rows">
    {#each parts as { key, head, r, i } (key)}
      <div class="slot" animate:flip={{ duration: 260 }}>{#if head}<h3>{head}</h3>{:else if r}{@const c = iconOf(r.categoryId)}
        <div class="item" class:off={!r.include}><label class="box"><input type="checkbox" aria-label="Include {r.desc}" bind:checked={r.include} /></label><div class="mid"><div class="top"><b>{r.desc}</b><span>{r.amount < 0 ? '+' : ''}{money(Math.abs(r.amount))}</span></div><div class="low"><small>{showDate(r.date)}{r.why ? `, ${WHY[r.why].toLowerCase()}` : ''}</small>{#if r.include}<button class="cat" class:none={!c} style:--k={c ? hue(c.icon) : 'var(--brand)'} aria-label="Category for {r.desc}, {c?.name ?? 'none'}" onclick={() => sort(i!)}>{#if c}<Icon name={c.icon} size={16} />{c.name}{:else}Choose{/if}</button>{/if}</div></div></div>{/if}</div>
    {/each}
  </div>
  <div class="foot">{#if before.length}<p class="soft" style:margin-bottom="10px">{before.length === picked.length ? 'All of these are' : `${before.length} of these ${before.length === 1 ? 'is' : 'are'}`} from before {view.waiting ? 'you entered your balance' : 'your last payday'}, so {before.length === 1 ? "it won't" : "they won't"} count against {view.waiting ? 'it' : 'this budget'}.</p>{/if}{#if totals.length}<label class="rep"><input type="checkbox" bind:checked={replace} /> Replace the totals you typed in, so nothing counts twice</label>{/if}<button class="btn" disabled={!picked.length} onclick={add}>Add {picked.length}, {money(picked.reduce((n, r) => n + r.amount, 0))}</button><button class="btn quiet none-bg" onclick={discard}>Discard</button></div>
{/if}
<style>
  .pick { display: flex; flex-direction: column; align-items: center; gap: 10px; margin: 18px 0; padding: 34px 16px; border: 2px dashed var(--soft); border-radius: 18px; cursor: pointer; text-align: center; overflow-wrap: anywhere; } .pick:focus-within { border-color: var(--brand); }
  .item { display: flex; gap: 12px; padding: 12px 0; border-top: 1px solid var(--line); } .item.off .mid { opacity: .55; } input[type=checkbox] { width: 24px; height: 24px; flex: none; accent-color: var(--brand); margin: 0; } .mid { flex: 1; min-width: 0; } .top, .low { display: flex; justify-content: space-between; align-items: center; gap: 10px; } .top b { font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .top span { white-space: nowrap; font-weight: 600; } small { color: var(--soft); font-size: 14px; } h3 { margin: 18px 0 8px; font-size: 15px; color: var(--soft); } .box { display: grid; place-items: center; width: 44px; height: 44px; margin: -10px -10px -10px -10px; flex: none; } .cat { display: inline-flex; align-items: center; gap: 7px; min-height: 44px; max-width: 65%; padding: 0 14px; border-radius: 22px; background: color-mix(in srgb, var(--k) 13%, transparent); color: var(--k); font-size: 15px; font-weight: 550; white-space: nowrap; overflow: hidden; } .low { margin-top: 4px; min-height: 24px; }
  .none-bg { background: none; min-height: 44px; margin: 6px 0 -12px; } .rows { margin-top: 12px; } .foot { position: sticky; bottom: -20px; background: var(--card); padding: 12px 0 20px; } .rep { display: flex; gap: 10px; align-items: center; margin-bottom: 12px; font-size: 15px; }
</style>
