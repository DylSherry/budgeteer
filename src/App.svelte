<script lang="ts">
  import { fly } from 'svelte/transition';
  import { ChartPie, Landmark, Plus, ReceiptText, Wallet } from '@lucide/svelte';
  import { findUpdate } from './pwa';
  import { app, leaveDemo, open, type Tab } from './store.svelte';
  import Accounts from './ui/Accounts.svelte';
  import Budget from './ui/Budget.svelte';
  import Locked from './ui/Locked.svelte';
  import Plan from './ui/Plan.svelte';
  import Sheets from './ui/Sheets.svelte';
  import Spending from './ui/Spending.svelte';
  import Welcome from './ui/Welcome.svelte';
  const TABS: [Tab, string, typeof Wallet][] = [['budget', 'Budget', Wallet], ['spending', 'Spending', ReceiptText], ['plan', 'Plan', ChartPie], ['accounts', 'Accounts', Landmark]];
  // Looks for a new version now and then, so Settings can show there's one.
  let looked = 0;
  const look = () => { if (document.hidden || app.screen !== 'open' || app.demo || !navigator.onLine || Date.now() - looked < 36e5) return; looked = Date.now(); findUpdate().then((v) => { app.update = v; }, () => {}); };
  $effect(() => { if (app.screen === 'open') look(); document.addEventListener('visibilitychange', look); return () => document.removeEventListener('visibilitychange', look); });
  $effect(() => { void app.tab; window.scrollTo(0, 0); });
  $effect(() => { document.documentElement.style.overflow = app.sheets.length ? 'hidden' : ''; });
</script>
{#snippet tab([id, name, I]: [Tab, string, typeof Wallet])}<button aria-label={name} aria-current={app.tab === id ? 'page' : undefined} onclick={() => { if (app.tab === id) window.scrollTo({ top: 0, behavior: 'smooth' }); else if (id === 'budget') app.viewing = app.now; app.tab = id; }}><I size={22} strokeWidth={1.9} /><span class:on={app.tab === id}>{name}</span></button>{/snippet}
<div inert={app.sheets.length > 0}>
  {#if app.screen === 'welcome'}<Welcome />{:else if app.screen === 'locked'}<Locked />{:else if app.screen === 'open' && app.data}
    {#if app.demo}<div class="demo"><span>Sample data, nothing is saved</span><button onclick={leaveDemo}>Set up mine</button></div>{/if}
    {#if app.tab === 'budget'}<Budget />{:else if app.tab === 'spending'}<Spending />{:else if app.tab === 'plan'}<Plan />{:else}<Accounts />{/if}
    <div class="fade"></div>
    <nav class="mat"><span class="pill" style:translate="{TABS.findIndex((t) => t[0] === app.tab) * 100}% 0"></span>{#each TABS as t (t[0])}{@render tab(t)}{/each}</nav>
    <button class="plus mat" aria-label="Add spending" onclick={() => open({ is: 'add' })}><Plus size={27} /></button>
  {/if}
</div>
{#each app.sheets as s, i (s.key)}<Sheets {s} top={i === app.sheets.length - 1} />{/each}
{#if app.cheers}{#key app.cheers}<div class="cheer"></div>{/key}{/if}
{#if app.toast}<div class="toast mat" class:high={['choose', 'import'].includes(app.sheets.at(-1)?.is ?? '')} role="status" transition:fly={{ y: 24, duration: 220 }}>{#if app.toast.good}<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="m7.5 12.5 3 3 6-6.5" /></svg>{/if}<span>{app.toast.text}</span>{#if app.toast.more}<button onclick={app.toast.more.run}>{app.toast.more.label}</button>{/if}{#if app.toast.undo}<button onclick={app.toast.undo}>Undo</button>{/if}</div>{/if}
{#if app.covered}<div class="cover"><Wallet size={40} /></div>{/if}
<style>
  nav, .plus { position: fixed; z-index: 10; bottom: calc(env(safe-area-inset-bottom) + 16px); height: 60px; } nav { left: max(16px, 50vw - 264px); width: calc(min(100vw, 560px) - 108px); display: grid; grid-template-columns: repeat(4, 1fr); padding: 4px; border-radius: 30px; }
  nav button { display: flex; flex-direction: column; align-items: center; justify-content: center; position: relative; border-radius: 26px; color: var(--soft); transition: color .2s; } nav [aria-current] { color: var(--brand); } .pill { position: absolute; inset: 4px auto 4px 4px; width: calc((100% - 8px) / 4); border-radius: 26px; background: light-dark(rgb(0 0 0 / .06), rgb(255 255 255 / .12)); transition: translate .45s cubic-bezier(.3, 1.3, .5, 1); }
  nav span:not(.pill) { font-size: 11px; line-height: 13px; font-weight: 600; height: 0; opacity: 0; overflow: hidden; transition: height .25s var(--ease), opacity .2s; } nav span.on { height: 14px !important; opacity: 1 !important; }
  .fade { position: fixed; z-index: 9; inset: auto 0 0; height: calc(env(safe-area-inset-bottom) + 116px); pointer-events: none; background: linear-gradient(to top, var(--bg) 42%, transparent); }
  .cheer { position: fixed; z-index: 39; inset: auto 0 0; height: 70vh; pointer-events: none; opacity: 0; background: radial-gradient(90% 100% at 50% 100%, color-mix(in srgb, var(--green) 38%, transparent), transparent); animation: cheer 1.5s var(--ease); } @keyframes cheer { 25% { opacity: 1; } }
  .toast svg { width: 26px; height: 26px; flex: none; margin: -2px -6px -2px 0; fill: none; stroke: var(--green); stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; } .toast circle { stroke-dasharray: 63; animation: draw .5s var(--ease) both; } .toast path { stroke-dasharray: 14; animation: draw .3s .35s var(--ease) both; } @keyframes draw { from { stroke-dashoffset: 63; } to { stroke-dashoffset: 0; } }
  .plus { right: max(16px, 50vw - 264px); width: 60px; border-radius: 50%; display: grid; place-items: center; color: var(--brand); transition: scale .2s var(--ease); } .plus:active { scale: .92; }
  .toast { position: fixed; z-index: 40; left: 50%; translate: -50% 0; bottom: calc(env(safe-area-inset-bottom) + 90px); display: flex; align-items: center; gap: 18px; max-width: calc(100vw - 32px); width: max-content; padding: 13px 18px; border-radius: 26px; font-weight: 500; } .toast.high { bottom: auto; top: calc(env(safe-area-inset-top) + 92px); } .toast button { color: var(--brand); font-weight: 650; padding: 10px; margin: -10px; }
  .demo { display: flex; justify-content: center; align-items: center; gap: 14px; padding: env(safe-area-inset-top) 16px 0; background: var(--tint); font-size: 14px; } .demo button { color: var(--brand); font-weight: 650; min-height: 44px; } .cover { position: fixed; inset: 0; z-index: 60; background: var(--bg); color: var(--brand); display: grid; place-items: center; }
</style>
