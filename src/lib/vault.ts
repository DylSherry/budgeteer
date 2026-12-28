/**
 * Keeps the budget encrypted on the phone.
 * A random key encrypts the data (AES-256-GCM). That key is itself stored encrypted, once by the passcode
 * (PBKDF2-SHA256) and once by the phone's fingerprint or face unlock (a passkey's PRF secret), if it's turned on.
 * Neither the passcode nor the unlocked key is ever written down.
 */
import { isData, type Data } from './budget';

type Bytes = Uint8Array<ArrayBuffer>;
interface Sealed { iv: Bytes; ct: Bytes }
interface PassLock extends Sealed { salt: Bytes; rounds: number }
interface BioLock extends Sealed { credential: Bytes; salt: Bytes }
interface Stored { rev: number; pass: PassLock; bio: BioLock | null; data: Sealed }

export const ROUNDS = 600_000;
export class WrongPasscode extends Error {}
export class ChangedElsewhere extends Error {}

const enc = new TextEncoder(), dec = new TextDecoder();
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));
async function seal(key: CryptoKey, plain: Bytes, label: string): Promise<Sealed> {
  const iv = random(12);
  return { iv, ct: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(label) }, key, plain)) };
}
const open = async (key: CryptoKey, s: Sealed, label: string): Promise<Bytes> => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: s.iv, additionalData: enc.encode(label) }, key, s.ct));
const aes = (raw: Bytes) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function passKey(passcode: string, salt: Bytes, rounds: number) {
  const base = await crypto.subtle.importKey('raw', enc.encode(passcode.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function lockWithPass(raw: Bytes, passcode: string): Promise<PassLock> {
  const salt = random(16);
  return { salt, rounds: ROUNDS, ...(await seal(await passKey(passcode, salt, ROUNDS), raw, 'budgeteer-pass')) };
}
async function openWithPass(p: PassLock, passcode: string): Promise<Bytes> {
  const key = await passKey(passcode, p.salt, p.rounds);
  try { return await open(key, p, 'budgeteer-pass'); } catch { throw new WrongPasscode(); }
}
const sealData = (key: CryptoKey, d: Data) => seal(key, enc.encode(JSON.stringify(d)), 'budgeteer-data');
async function openData(key: CryptoKey, s: Sealed): Promise<Data> {
  const d: unknown = JSON.parse(dec.decode(await open(key, s, 'budgeteer-data')));
  if (!isData(d)) throw new Error('This budget was made by a newer version. Update the app first.');
  return d;
}

// Storage
const db = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open('budgeteer', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('vault');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function store<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore, done: (v: T) => void, tx: IDBTransaction) => void): Promise<T> {
  const d = await db();
  try {
    return await new Promise<T>((ok, no) => {
      const tx = d.transaction('vault', mode, { durability: 'strict' }); let v: T;
      tx.oncomplete = () => ok(v); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error ?? new ChangedElsewhere());
      work(tx.objectStore('vault'), (x) => { v = x; }, tx);
    });
  } finally { d.close(); }
}
const load = () => store<Stored | undefined>('readonly', (s, done) => { const r = s.get('main'); r.onsuccess = () => done(r.result); });
/** Refuses to write over changes made in another tab. */
const write = (next: Stored, expected: number | null) => store<void>('readwrite', (s, _done, tx) => {
  const r = s.get('main');
  r.onsuccess = () => { if (expected !== null && (r.result as Stored | undefined)?.rev !== expected) tx.abort(); else s.put(next, 'main'); };
});

let session: { raw: Bytes; key: CryptoKey; stored: Stored } | null = null;
const live = () => { if (!session) throw new Error('Locked'); return session; };
async function begin(raw: Bytes, stored: Stored) { const key = await aes(raw), data = await openData(key, stored.data); session = { raw, key, stored }; return data; }
async function update(change: Partial<Stored>) { const s = live(), next = { ...s.stored, ...change, rev: s.stored.rev + 1 }; await write(next, s.stored.rev); s.stored = next; }

export async function status() { const s = await load(); return { exists: !!s, bio: !!s?.bio }; }
export async function create(passcode: string, data: Data) {
  const raw = random(32), key = await aes(raw), stored: Stored = { rev: 1, pass: await lockWithPass(raw, passcode), bio: null, data: await sealData(key, data) };
  await write(stored, null); session = { raw, key, stored };
  navigator.storage?.persist?.().catch(() => {});
}
export async function unlock(passcode: string) { const s = await load(); if (!s) throw new Error('Nothing saved'); return begin(await openWithPass(s.pass, passcode), s); }
export async function save(data: Data) { const s = live(); await update({ data: await sealData(s.key, data) }); }
export function lock() { session?.raw.fill(0); session = null; }
export const isBioOn = () => !!session?.stored.bio;
export async function checkPasscode(passcode: string) { (await openWithPass(live().stored.pass, passcode)).fill(0); }
export async function changePasscode(passcode: string) { await update({ pass: await lockWithPass(live().raw, passcode) }); }
export async function erase() { lock(); await store<void>('readwrite', (s) => { s.clear(); }); }

// Fingerprint or face unlock
export async function bioAvailable() { try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; } }
/** The browser checked the fingerprint but can't give out the secret that opens the budget. */
export class NoSecret extends Error { constructor() { super("This browser can't unlock encrypted data with a fingerprint."); } }
let asking: AbortController | null = null;
/** Takes down a fingerprint prompt that's still open. */
export const cancelBio = () => { asking?.abort(); asking = null; };
async function bioKey(credential: Bytes, salt: Bytes) {
  cancelBio(); asking = new AbortController();
  const got = await navigator.credentials.get({ signal: asking.signal, publicKey: { timeout: 60_000, challenge: random(32), rpId: location.hostname, userVerification: 'required', allowCredentials: [{ type: 'public-key', id: credential }], extensions: { prf: { eval: { first: salt } } } } }) as PublicKeyCredential | null;
  const secret = got?.getClientExtensionResults().prf?.results?.first;
  if (!secret) throw new NoSecret();
  return secretKey(secret as ArrayBuffer, salt);
}
async function secretKey(secret: ArrayBuffer, salt: Bytes) {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode('budgeteer-bio') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function turnOnBio() {
  const salt = random(32);
  cancelBio(); asking = new AbortController();
  const made = await navigator.credentials.create({ signal: asking.signal, publicKey: {
    timeout: 60_000,
    challenge: random(32), rp: { name: 'Budgeteer', id: location.hostname }, user: { id: random(16), name: 'Budgeteer', displayName: 'Budgeteer' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' }, extensions: { prf: { eval: { first: salt } } },
  } }) as PublicKeyCredential | null;
  if (!made) throw new Error('Fingerprint unlock was cancelled.');
  const credential = new Uint8Array(made.rawId);
  // Some phones hand over the secret straight away, others only on a second check.
  const now = made.getClientExtensionResults().prf?.results?.first;
  const sealed = await seal(now ? await secretKey(now as ArrayBuffer, salt) : await bioKey(credential, salt), live().raw, 'budgeteer-bio');
  await update({ bio: { credential, salt, ...sealed } });
}
export const turnOffBio = () => update({ bio: null });
export async function unlockWithBio() {
  const s = await load(); if (!s?.bio) throw new Error('Fingerprint unlock is off.');
  return begin(await open(await bioKey(s.bio.credential, s.bio.salt), s.bio, 'budgeteer-bio'), s);
}

// Backups: the same encrypted data, opened with the passcode
const b64 = (b: Bytes) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
const unb64 = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export async function backup(data: Data): Promise<string> {
  const s = live(), d = await sealData(s.key, data), p = s.stored.pass;
  return JSON.stringify({ app: 'budgeteer', format: 1, pass: { salt: b64(p.salt), rounds: p.rounds, iv: b64(p.iv), ct: b64(p.ct) }, data: { iv: b64(d.iv), ct: b64(d.ct) } });
}
/** Opens a backup and makes it the budget on this phone. The backup's passcode becomes the passcode. */
export async function restore(text: string, passcode: string): Promise<Data> {
  let stored: Stored;
  try {
    const f = JSON.parse(text);
    if (f.app !== 'budgeteer' || f.format !== 1 || !(f.pass.rounds >= 100_000 && f.pass.rounds <= 10_000_000)) throw 0;
    stored = { rev: Date.now(), bio: null, pass: { salt: unb64(f.pass.salt), rounds: f.pass.rounds, iv: unb64(f.pass.iv), ct: unb64(f.pass.ct) }, data: { iv: unb64(f.data.iv), ct: unb64(f.data.ct) } };
  } catch { throw new Error("That isn't a Budgeteer backup file."); }
  const raw = await openWithPass(stored.pass, passcode), key = await aes(raw), data = await openData(key, stored.data);
  await write(stored, null); lock(); session = { raw, key, stored };
  return data;
}
