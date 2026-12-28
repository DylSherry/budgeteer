import '@fontsource-variable/hanken-grotesk';
import './app.css';
import { mount } from 'svelte';
import { startPwa } from './pwa';
import { app, start } from './store.svelte';
import App from './App.svelte';

// The phone's own bars match the page.
const dark = matchMedia('(prefers-color-scheme: dark)');
const bars = () => document.querySelector('meta[name=theme-color]')!.setAttribute('content', dark.matches ? '#0F1614' : '#EDF1EF');
bars(); dark.addEventListener('change', bars);

if (window.top === window.self) { // never run inside another site's page
  startPwa(() => !app.sheets.length && !app.saving && app.screen !== 'welcome');
  mount(App, { target: document.getElementById('app')! });
  start().catch(() => { document.getElementById('app')!.textContent = "Budgeteer can't open its storage. Turn off private browsing and try again."; });
}
