<script lang="ts">
  import { Check, ChevronDown, ChevronRight, Pencil, Settings } from '@lucide/svelte';
  import { slide } from 'svelte/transition';
  import { dayDiff, dueOn, hasPot, inPot, money, pace, rands, showDate, toggleDone, type Account, type Line } from '../lib/budget';
  import type { Step } from '../lib/places';
  import { app, commit, open, view } from '../store.svelte';
  import { todos } from '../todo';
  import Icon, { hue } from './Icon.svelte';
  import Months from './Months.svelte';
  import Runway from './Runway.svelte';
  import Steps from './Steps.svelte';
  import { TYPES } from './Accounts.svelte';
  const p = $derived(view.period), s = $derived(view.sum), past = $derived(view.history);
  const of = (...kinds: string[]) => s.lines.filter((l) => kinds.includes(l.cat.kind) && (past ? l.spent : l.alloc || l.spent || l.kept || (hasPot(l.cat) && !l.cat.archived)));
  const groups = $derived([{ id: 'aside', title: 'Saving', lines: of('save', 'goal', 'yearly') }, { id: 'bills', title: 'Bills', lines: of('bill') }]);
  const everyday = $derived(of('everyday')), month = $derived(s.daysLeft ? Math.min(100, (s.elapsed + 1) / p.days * 100) : 100);
  const pool = $derived(s.everydayPlan + s.kept + s.back + s.carried), used = $derived(pool > 0 ? Math.min(100, Math.max(0, (1 - s.left / pool) * 100)) : s.left < 0 ? 100 : 0);
  const hot = $derived(!past && (s.left < 0 || (s.daysLeft > 0 && s.elapsed >= 3 && used > month * 1.15)));
  const todo = $derived(todos());
  // Changes to an earlier month have to be asked for each time.
  $effect(() => { void p.start; app.editPast = false; return () => { app.editPast = false; }; });
  /** Rows leave out the R, since everything here is money. */
  const plain = (c: number) => rands(c).replace('R\u00a0', '');
  const isDone = (l: Line) => l.left <= 0 && (l.alloc > 0 || l.spent > 0);
  /** The date to show under a name: a bill's day, or a yearly cost that's nearly due. */
  function due(l: Line): string | null {
    if (!view.isNow || isDone(l)) return null;
    if (l.cat.kind === 'bill') return l.alloc ? dueOn(l.cat, p, app.now) : null;
    return l.cat.fund?.by && dayDiff(app.now, l.cat.fund.by) <= 30 ? l.cat.fund.by : null;
  }
  const when = (d: string) => (d === app.now ? 'Due today' : dayDiff(app.now, d) === 1 ? 'Due tomorrow' : d < app.now ? `Was due ${showDate(d)}` : `Due ${showDate(d)}`);
  /** Bills with a date come first, soonest at the top. */
  const byDate = (lines: Line[]) => [...lines].sort((a, b) => (due(a) ?? '9').localeCompare(due(b) ?? '9'));
  let shown = $state<Record<string, boolean>>({}), just = $state<string[]>([]);
  const word = (l: Line) => (l.cat.kind === 'save' ? 'moved' : hasPot(l.cat) ? 'moved' : 'paid');
  const rest = (lines: Line[]) => lines.reduce((n, l) => n + Math.max(0, l.left), 0);
  const markTip = $derived(view.isNow && !view.d.knowsMark && s.everydaySpent > 0 && s.elapsed > 0);
  let days = $state(false);
  /** How the big number came about. */
  const steps = $derived<Step[]>([{ text: 'Planned for everyday', amount: s.everydayPlan }, { text: 'Kept from before', amount: s.kept }, { text: 'From last month', amount: s.carried }, { text: 'Taken out of savings', amount: s.back }, { text: 'Spent', amount: -s.everydaySpent }, { text: 'Bills and saving over plan', amount: s.left - pool + s.everydaySpent }].filter((x, i) => !i || x.amount));
  const account = (l: Line): Account | undefined => view.d.accounts.find((a) => a.id === l.cat.accountId);
  /** Where a saving goes, when that isn't already its name. */
  const to = (l: Line) => { if (l.cat.kind === 'bill' || past || isDone(l)) return null; const a = account(l); return a ? (a.type === 'spending' ? 'Stays in the bank' : a.name === l.cat.name ? null : `To ${a.name}`) : 'Stays in the bank'; };
  interface Transfer { account: Account; lines: Line[] }
  /** Savings that go to the same account are one transfer at the bank. */
  function transfers(lines: Line[]): { transfers: Transfer[]; rest: Line[] } {
    const by = new Map<Account, Line[]>();
    for (const l of lines) { const a = account(l); if (a && a.type !== 'spending' && l.alloc && !isDone(l)) by.set(a, [...(by.get(a) ?? []), l]); }
    const many = [...by].filter(([, l]) => l.length > 1).map(([account, lines]) => ({ account, lines }));
    return { transfers: many, rest: lines.filter((l) => !many.some((t) => t.lines.includes(l))) };
  }
  function moveAll(t: Transfer) { const ids = t.lines.map((l) => l.cat.id), n = rest(t.lines); commit((d) => { for (const id of ids) toggleDone(d, id, p, app.now); }, `${money(n)} moved to ${t.account.name}`); }
  function tick(l: Line) { if (!isDone(l)) { const id = l.cat.id; just.push(id); setTimeout(() => { just = just.filter((x) => x !== id); }, 700); } let ok = true; const done = l.left <= 0; commit((d) => { ok = toggleDone(d, l.cat.id, p, app.now); }, `${l.cat.name} ${done ? 'unticked' : word(l)}`); if (!ok) { app.toast = null; open({ is: 'category', id: l.cat.id }); } }
</script>
{#snippet line(value: number, mark: number | null, warn: boolean)}<span class="track" class:hot={warn}><i style:width="{Math.min(100, Math.max(0, value))}%"></i>{#if mark !== null}<u style:left="{mark}%"></u>{/if}</span>{/snippet}
{#snippet item(l: Line)}{@const done = isDone(l)}{@const f = l.cat.fund}{@const on = due(l)}
  <div class="row" class:done={done && !past}><button class="open" onclick={() => open({ is: 'category', id: l.cat.id })}><span class="ico" style:--k={hue(l.cat.icon)}><Icon name={l.cat.icon} /></span>
    <span class="mid"><span class="top"><b>{l.cat.name}</b>{#if l.alloc || l.spent}<span class="num">{plain(!past && l.left > 0 ? l.left : l.spent)}</span>{/if}</span>{#if f?.target && !past}{@render line(inPot(view.d, l.cat) / f.target * 100, null, false)}{/if}{#if on}<small class:hot={f || on < app.now}>{when(on)}</small>{:else if to(l)}<small>{to(l)}</small>{/if}</span></button>
    {#if !past && (l.alloc || l.spent)}{#if view.fixed}<span class="tick still" class:done>{#if done}<span><Check size={15} strokeWidth={3} /></span>{/if}</span>{:else}<button class="tick" class:done role="checkbox" aria-checked={done} aria-label="{l.cat.name} {word(l)}" onclick={() => tick(l)}><span><Check size={15} strokeWidth={3} /></span></button>{/if}{/if}</div>
{/snippet}
<div class="glow" class:hot></div>
<div class="page">
  <header>
    <div class="when"><Months quiet title /></div>
    {#if !view.isNow && !past}<button class="icon-btn edit" aria-label="Make changes" aria-pressed={app.editPast} onclick={() => { app.editPast = !app.editPast; }}><Pencil size={19} strokeWidth={1.75} /></button>{/if}
    <button class="icon-btn" class:news={!!app.update} aria-label={app.update ? 'Settings, update ready' : 'Settings'} onclick={() => open({ is: 'settings' })}><Settings size={21} strokeWidth={1.75} /></button>
  </header>

  <button class="hero" aria-expanded={days} aria-label="{past ? 'Spent' : 'Left to spend'}: {rands(past ? s.everydaySpent : s.left)}. Show each day" onclick={() => { days = !days; }}>
    <span class="big" class:bad={s.left < 0 && !past}>{rands(past ? s.everydaySpent : s.left)}</span>
    {#if !past}<span class="label">{s.left < 0 ? 'Overspent' : 'Left to spend'}</span>{@render line(used, s.daysLeft ? month : null, hot)}
      <span class="foot"><span>{s.daysLeft ? (s.left < 0 ? 'Over' : `${rands(s.perDay)} a day`) : 'Left over'}</span><i class="more" class:up={days}><ChevronDown size={18} /></i>{#if s.daysLeft}<span>{s.daysLeft} {s.daysLeft === 1 ? 'day' : 'days'}</span>{/if}</span>{:else}<span class="foot one">Before your budget<i class="more" class:up={days}><ChevronDown size={18} /></i></span>{/if}
  </button>
  {#if markTip}<button class="tip" onclick={() => commit((d) => { d.knowsMark = true; })}><span>The small mark is today. Keep the line behind it and your money lasts.</span><b>Got it</b></button>{/if}
  {#if days}<div transition:slide={{ duration: 260 }}><Runway />{#if !past}<Steps {steps} total={s.left} label="Left to spend" />{/if}{#if s.carried && view.isNow}<button class="carried" onclick={() => open({ is: 'leftover' })}>{rands(s.carried)} came from last month</button>{/if}</div>{/if}

  {#if todo.length === 1}{@const t = todo[0]!}<button class="note" class:over={t.hot} onclick={t.run}>{t.text}<ChevronRight size={18} /></button>
  {:else if todo.length}<button class="note" class:over={todo[0]!.hot} onclick={() => open({ is: 'todo' })}>{todo.length} things to sort out<ChevronRight size={18} /></button>{/if}

  <div class="sect first"><h2>Everyday</h2>{#if everyday.length}<span>{past ? 'spent' : 'left'}</span>{/if}</div>
  <div class="list">
    {#each everyday as l (l.cat.id)}{@const x = past ? 'none' : pace(l, s, p)}{@const warn = x === 'over' || x === 'fast'}{@const has = l.alloc + l.kept}
      <button class="row" onclick={() => open({ is: 'category', id: l.cat.id })} aria-label="{l.cat.name}: {past ? `${money(l.spent)} spent` : l.left < 0 ? `${money(-l.left)} over` : `${rands(l.left)} left`}{x === 'fast' ? ', ahead of the month' : ''}">
        <span class="ico" style:--k={hue(l.cat.icon)}><Icon name={l.cat.icon} /></span>
        <span class="mid"><span class="top"><b>{l.cat.name}</b><span class="num" class:hot={warn}>{plain(past ? l.spent : l.left)}</span></span>{#if !past}{@render line(has ? l.spent / has * 100 : l.spent > 0 ? 100 : 0, s.daysLeft && s.elapsed && !l.cat.keep ? month : null, warn)}{/if}</span>
      </button>
    {:else}<div class="empty">{#if past}Nothing here{:else}<button class="btn" onclick={() => { app.tab = 'plan'; }}>Plan your spending</button>{/if}</div>{/each}
  </div>

  {#each groups as g, gi (g.id)}{#if g.lines.length}{@const fold = past ? [] : g.lines.filter((l) => isDone(l) && !just.includes(l.cat.id))}{@const open1 = g.lines.filter((l) => !fold.includes(l))}{@const split = g.id === 'aside' && !past && !view.fixed ? transfers(open1) : { transfers: [], rest: open1 }}{@const live = byDate(split.rest)}
    <div class="sect"><h2>{g.title}</h2>{#if !past && rest(g.lines)}<span>{rands(rest(g.lines))} {g.id === 'bills' ? (view.isNow ? 'to pay' : 'not paid') : view.isNow ? 'to move' : 'not moved'}</span>{/if}</div>
    {#if !gi && !markTip && !view.d.knowsTick && view.isNow && !past && open1.length}<button class="tip" style:margin="0 0 10px" onclick={() => commit((d) => { d.knowsTick = true; })}><span>Tick each one after you've moved it in your bank app. Budgeteer can't move money.</span><b>Got it</b></button>{/if}
    <div class="list">
      {#each split.transfers as t (t.account.id)}<div class="part" out:slide={{ duration: 240 }}><div class="row"><button class="open" aria-expanded={!!shown[t.account.id]} onclick={() => { shown[t.account.id] = !shown[t.account.id]; }}><span class="ico" style:--k={hue(TYPES[t.account.type][1])}><Icon name={TYPES[t.account.type][1]} /></span><span class="mid"><span class="top"><b>To {t.account.name}</b><span class="num">{plain(rest(t.lines))}</span></span><small class="names">{t.lines.map((l) => l.cat.name).join(', ')}</small></span></button><button class="tick" role="checkbox" aria-checked="false" aria-label="All to {t.account.name} moved" onclick={() => moveAll(t)}><span></span></button></div>
        {#if shown[t.account.id]}<div class="each" transition:slide={{ duration: 240 }}>{#each t.lines as l (l.cat.id)}{@render item(l)}{/each}</div>{/if}</div>{/each}
      {#each live as l (l.cat.id)}<div class="part" out:slide={{ duration: 240 }}>{@render item(l)}</div>{/each}
      {#if fold.length}<button class="row folded" aria-expanded={!!shown[g.id]} onclick={() => { shown[g.id] = !shown[g.id]; }}><span class="ico"><Check size={18} strokeWidth={2.5} /></span><span class="mid"><b>{fold.length} done</b></span><i class="more" class:up={shown[g.id]}><ChevronDown size={18} /></i></button>
        {#if shown[g.id]}<div transition:slide={{ duration: 240 }}>{#each fold as l (l.cat.id)}<div class="part">{@render item(l)}</div>{/each}</div>{/if}{/if}
    </div>
  {/if}{/each}
</div>
<style>
  .glow { position: absolute; inset: 0 0 auto; height: 440px; pointer-events: none; background: radial-gradient(80% 100% at 50% 0, color-mix(in srgb, var(--brand) 20%, transparent), transparent); transition: opacity .4s; } .glow.hot { background: radial-gradient(80% 100% at 50% 0, color-mix(in srgb, var(--hot) 22%, transparent), transparent); }
  .page { position: relative; } header { margin-bottom: 0 !important; } .when { display: flex; align-items: center; margin-left: -12px; } .carried { display: block; margin: 0 auto; min-height: 44px; color: var(--brand); font-size: 15px; font-weight: 550; } .news { position: relative; } .news::after { content: ''; position: absolute; top: 9px; right: 9px; width: 9px; height: 9px; border-radius: 50%; background: var(--brand); box-shadow: 0 0 0 2px var(--bg); }
  .edit { margin-left: auto; } .edit[aria-pressed=true] { color: var(--brand); background: var(--tint); } header > .icon-btn:last-child { margin-right: -10px; }
  .label { display: block; color: var(--soft); font-size: 15px; margin: -18px 0 20px; } .names { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .each { padding-left: 14px; }
  .more { display: grid; place-items: center; color: var(--soft); transition: rotate .25s var(--ease); } .more.up { rotate: 180deg; } .foot.one .more { margin-left: 6px; }
  .tip { display: flex; align-items: center; gap: 16px; width: 100%; margin-top: 8px; padding: 12px 18px; border-radius: 24px; background: var(--card); font-size: 15px; } .tip b { color: var(--brand); font-weight: 600; white-space: nowrap; }
  .part { position: relative; } .part + .part::before, .part + .folded::before, .folded + div .part::before { content: ''; position: absolute; z-index: 1; top: 0; left: 68px; right: 16px; border-top: 1px solid var(--line); } .folded b { color: var(--soft); } .folded .more { margin-right: 6px; }
  .hero { display: block; width: 100%; padding: 26px 8px 10px; text-align: center; border-radius: 24px; } .big { display: block; font-size: clamp(52px, 16vw, 66px); font-weight: 600; letter-spacing: -.045em; line-height: 1; margin-bottom: 28px; } .hero .track { height: 8px; }
  .foot { display: flex; justify-content: space-between; color: var(--soft); font-size: 15px; margin-top: 12px; } .foot.one { justify-content: center; margin-top: -14px; }
  .track { display: block; position: relative; height: 4px; border-radius: 9px; background: var(--track); } .track i { position: absolute; inset: 0 auto 0 0; border-radius: 9px; background: var(--brand); transition: width .6s var(--ease), background .3s; } .track.hot i { background: var(--hot); } .track u { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; border-radius: 2px; background: var(--ink); box-shadow: 0 0 0 1.5px var(--card); } .hero .track u { top: -4px; bottom: -4px; box-shadow: none; } .row .track { margin-top: 9px; } .row .track u { background: var(--soft); }
  .note { display: flex; justify-content: space-between; align-items: center; width: 100%; min-height: 48px; margin-top: 12px; padding: 0 12px 0 18px; border-radius: 24px; background: var(--tint); color: var(--brand); font-weight: 550; } .note.over { background: color-mix(in srgb, var(--hot) 14%, transparent); color: var(--hot); }
  .first { margin-top: 26px; } .top { display: flex; justify-content: space-between; gap: 10px; } .hot { color: var(--hot); } .track.hot, .glow.hot { color: inherit; } .row { min-height: 66px; } .row.done b, .row.done .num { color: var(--soft); } .row.done .ico { opacity: .55; } .row.done .track { opacity: .5; }
  .open { flex: 1; min-width: 0; display: flex; align-items: center; gap: 14px; min-height: 44px; } .tick { width: 44px; height: 44px; margin: 0 -8px 0 -4px; display: grid; place-items: center; } .tick span { width: 26px; height: 26px; border-radius: 50%; border: 1.5px solid var(--soft); display: grid; place-items: center; color: transparent; transition: background .2s, border-color .2s, transform .25s var(--ease); } .tick.done span { background: var(--brand); border-color: var(--brand); color: var(--card); } .tick:active span { transform: scale(.85); }
</style>
