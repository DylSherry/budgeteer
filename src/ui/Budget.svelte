<script lang="ts">
  import { Check, ChevronLeft, ChevronRight, Settings, TriangleAlert } from '@lucide/svelte';
  import { addDays, dayDiff, hasPot, inPot, money, pace, rands, showDate, toggleDone, type Line } from '../lib/budget';
  import { app, commit, open, view } from '../store.svelte';
  import Icon from './Icon.svelte';
  import Runway from './Runway.svelte';
  const p = $derived(view.period), s = $derived(view.sum);
  const of = (k: string) => s.lines.filter((l) => l.cat.kind === k && (l.alloc || l.spent || (hasPot(l.cat) && !l.cat.archived)));
  const groups = $derived([{ kind: 'save', title: 'Move to savings', lines: of('save'), done: 'Moved' }, { kind: 'goal', title: 'Goals', lines: of('goal'), done: 'Set aside' }, { kind: 'bill', title: 'Bills', lines: of('bill'), done: 'Paid' }, { kind: 'yearly', title: 'Yearly expenses', lines: of('yearly'), done: 'Set aside' }]);
  const everyday = $derived(of('everyday')), mark = $derived(s.daysLeft && s.elapsed ? (s.elapsed + 1) / p.days * 100 : null);
  const oldest = $derived(view.d.txs.reduce((m, t) => (t.date < m ? t.date : m), app.now));
  const stale = $derived(!app.demo && dayDiff(view.d.lastBackup ?? view.d.created, app.now) >= 30);
  const word = (l: Line) => { if (view.history) return `${money(l.spent)}`; const x = pace(l, s, p); return x === 'over' ? `${money(-l.left)} over` : `${rands(l.left)} left`; };
  const due = (l: Line) => !!l.cat.fund?.by && view.isNow && dayDiff(app.now, l.cat.fund.by) <= 30;
  function tick(l: Line) { let ok = true; const done = l.left <= 0; commit((d) => { ok = toggleDone(d, l.cat.id, p, app.now); }, `${l.cat.name} ${done ? 'unticked' : l.cat.kind === 'save' ? 'moved' : hasPot(l.cat) ? 'set aside' : 'paid'}`); if (!ok) { app.toast = null; open({ is: 'category', id: l.cat.id }); } }
</script>
<div class="page">
  <header>
    <div class="when"><button class="icon-btn" aria-label="Previous month" disabled={p.start <= oldest} onclick={() => { app.viewing = addDays(p.start, -1); }}><ChevronLeft size={22} /></button>
      <h1>{showDate(p.start)} to {showDate(p.end)}</h1>
      <button class="icon-btn" aria-label="Next month" disabled={view.isNow} onclick={() => { app.viewing = addDays(p.end, 1); if (view.isNow) app.viewing = app.now; }}><ChevronRight size={22} /></button></div>
    <button class="icon-btn" aria-label="Settings" onclick={() => open({ is: 'settings' })}><Settings size={22} /></button>
  </header>
  <section class="hero"><p class="soft">{view.history ? 'Everyday spending before your budget started' : s.daysLeft ? 'Left for everyday spending' : 'Left over at the end'}</p><p class="big" class:bad={s.left < 0 && !view.history}>{rands(view.history ? s.everydaySpent : s.left)}</p><Runway />{#if s.back > 0}<p class="soft" style:margin-top="8px">Includes {money(s.back)} taken from savings</p>{/if}</section>

  {#if view.waiting && !s.plan.income}<button class="note" onclick={() => { app.tab = 'plan'; }}><span>What do you have to live on until your first pay?</span><b>Add it</b></button>{/if}
  {#if s.unassigned && view.isNow && s.plan.income}
    <button class="note" class:over={s.unassigned < 0} onclick={() => { app.tab = 'plan'; }}><span>{s.unassigned > 0 ? `${rands(s.unassigned)} ${view.waiting ? 'of your money' : 'of your pay'} has no job yet` : `Your plan is ${rands(-s.unassigned)} more than ${view.waiting ? 'you have' : 'your pay'}`}</span><b>Open plan</b></button>
  {/if}
  {#if s.uncategorised && !view.history}<button class="note" onclick={() => { app.tab = 'spending'; }}><span>{money(s.uncategorised)} spent without a category</span><b>Sort it</b></button>{/if}
  {#if stale}<button class="note" onclick={() => open({ is: 'settings' })}><span>{view.d.lastBackup ? 'Your last backup is over a month old' : 'You have no backup yet'}</span><b>Back up</b></button>{/if}

  <div class="sect"><h2>Everyday</h2><span>{rands(s.everydaySpent)}{view.history ? '' : ` of ${rands(s.everydayPlan)}`}</span></div>
  <div class="list">
    {#each everyday as l (l.cat.id)}{@const x = view.history ? 'none' : pace(l, s, p)}
      <button class="row k-everyday" onclick={() => open({ is: 'category', id: l.cat.id })}>
        <span class="ico"><Icon name={l.cat.icon} /></span>
        <span class="mid"><span class="top"><b>{l.cat.name}</b><span class="num" class:bad={x === 'over'}>{word(l)}</span></span>
          {#if !view.history}<span class="bar"><i class:over={x === 'over'} style:width="{l.alloc ? Math.min(100, Math.max(0, l.spent / l.alloc * 100)) : 100}%"></i>{#if mark}<u style:left="{mark}%"></u>{/if}</span>
          <small class:warn={x === 'fast'}>{#if x === 'fast'}<TriangleAlert size={13} aria-hidden="true" /> Going faster than the month{:else}{money(l.spent)} of {money(l.alloc)}{/if}</small>{/if}</span>
      </button>
    {:else}{#if view.history}<div class="empty">Nothing here.</div>{:else}<div class="empty"><b>No everyday budgets yet</b>Decide what you can spend on things like groceries and transport.<button class="btn" onclick={() => { app.tab = 'plan'; }}>Open plan</button></div>{/if}{/each}
  </div>

  {#each groups as g (g.kind)}{#if g.lines.length && (!view.history || g.lines.some((l) => l.spent))}
    <div class="sect"><h2>{g.title}</h2>{#if !view.history && g.lines.some((l) => l.alloc)}<span>{g.lines.filter((l) => l.alloc && l.left <= 0).length} of {g.lines.filter((l) => l.alloc).length} done</span>{/if}</div>
    <div class="list">
      {#each g.lines as l (l.cat.id)}{@const done = l.left <= 0}
        <div class="row k-{g.kind}"><button class="open" onclick={() => open({ is: 'category', id: l.cat.id })}><span class="ico"><Icon name={l.cat.icon} /></span><span class="mid"><b>{l.cat.name}</b><small class:warn={due(l)}>{l.cat.fund ? `${rands(inPot(view.d, l.cat))} of ${rands(l.cat.fund.target)}${l.cat.fund.by ? `, ${due(l) ? 'due' : 'by'} ${showDate(l.cat.fund.by)}` : ''}` : done ? g.done : l.spent > 0 ? `${money(l.spent)} so far` : 'To do'}</small></span>{#if l.alloc || l.spent}<span class="num">{money(l.alloc || l.spent)}</span>{/if}</button>
          {#if !view.history && (l.alloc || l.spent)}<button class="tick" class:done role="checkbox" aria-checked={done} aria-label="{l.cat.name} {g.done.toLowerCase()}" onclick={() => tick(l)}><span><Check size={17} strokeWidth={3} /></span></button>{/if}</div>
      {/each}
    </div>
  {/if}{/each}
</div>
<style>
  .when { display: flex; align-items: center; margin-left: -12px; } header h1 { font-size: 17px !important; letter-spacing: 0 !important; min-width: 142px; text-align: center; } .icon-btn:disabled { opacity: .3; }
  .hero { padding: 14px 4px 4px; } .big { font-size: 60px; font-weight: 680; letter-spacing: -.045em; line-height: 1.05; margin-left: -2px; }
  .note { display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; min-height: 50px; margin-top: 12px; padding: 10px 16px; border-radius: 14px; background: var(--tint); } .note b { color: var(--brand); font-weight: 600; white-space: nowrap; } .note.over { background: color-mix(in srgb, var(--bad) 13%, transparent); }
  .top { display: flex; justify-content: space-between; gap: 10px; } .row small { display: flex; align-items: center; gap: 4px; } small.warn { color: var(--warn); }
  .bar { display: block; position: relative; height: 6px; border-radius: 3px; background: var(--sunk); margin: 7px 0 6px; } .bar i { position: absolute; inset: 0 auto 0 0; border-radius: 3px; background: var(--k); transition: width .5s var(--ease); } .bar i.over { background: var(--bad); } .bar u { position: absolute; top: -3px; width: 2px; height: 12px; margin-left: -1px; border-radius: 1px; background: var(--ink); }
  .open { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 44px; } .tick { width: 44px; height: 44px; margin: 0 -8px 0 -4px; display: grid; place-items: center; } .tick span { width: 27px; height: 27px; border-radius: 9px; border: 2px solid var(--soft); display: grid; place-items: center; color: transparent; transition: background .2s, border-color .2s, transform .25s var(--ease); } .tick.done span { background: var(--k); border-color: var(--k); color: var(--card); } .tick:active span { transform: scale(.85); }
</style>
