/** A statement shared from another app, like a bank app. It waits on the phone until it's picked up once. */
const STORE = 'budgeteer-shared';
export async function takeShared(): Promise<File | null> {
  try {
    if (!(await caches.has(STORE))) return null;
    const r = await (await caches.open(STORE)).match('./shared-file'), f = r ? new File([await r.blob()], decodeURIComponent(r.headers.get('x-name') ?? 'statement')) : null;
    await caches.delete(STORE);
    return f;
  } catch { return null; }
}
/** True when the app was opened by sharing a file to it. Forgets anything left from an earlier time that wasn't picked up. */
export function openedByShare(): boolean {
  const yes = new URLSearchParams(location.search).has('shared');
  if (yes) history.replaceState(history.state, '', './'); else if ('caches' in window) void caches.delete(STORE).catch(() => {});
  return yes;
}
