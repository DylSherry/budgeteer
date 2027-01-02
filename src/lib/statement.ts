/** Reads bank statements. Everything happens on the phone; the file is never uploaded. */
import type { Data, Period } from './budget';
import { dayDiff, iso } from './budget';

/** amount is positive for money out and negative for money in, bank fee included. */
export interface Row { date: string; desc: string; amount: number; balance: number | null }

const MONTHS = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
export function readDate(s: string): string | null {
  const t = s.trim(); let y: number, m: number, d: number, x;
  if ((x = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t)) || (x = /^(\d{4})(\d\d)(\d\d)$/.exec(t))) [y, m, d] = [+x[1]!, +x[2]!, +x[3]!];
  else if ((x = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/.exec(t))) [y, m, d] = [+x[3]!, +x[2]!, +x[1]!];
  else if ((x = /^(\d{1,2})[ -]([a-z]{3})[a-z]*[ -](\d{4})/i.exec(t))) [y, m, d] = [+x[3]!, MONTHS.indexOf(x[2]!.toLowerCase()) + 1, +x[1]!];
  else return null;
  if (m < 1 || m > 12 || d < 1) return null;
  const out = iso(y, m - 1, d);
  return +out.slice(8) === d ? out : null;
}
export function readMoney(s: string): number | null {
  let t = s.replace(/[R\s\u00a0\u202f]/g, '').replace(/\u2212/g, '-');
  if (!t) return null;
  const neg = /^\(.*\)$/.test(t) || t.startsWith('-') || t.endsWith('-');
  t = t.replace(/[()+-]/g, '');
  if (/,\d{2}$/.test(t) && !t.includes('.')) t = t.replace(',', '.');
  t = t.replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(+t * 100) * (neg ? -1 : 1);
}

export function cells(text: string): string[][] {
  const head = text.slice(0, 2000), sep = [',', ';', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0]!;
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
/** Finds the columns by their headings, so it isn't tied to one bank's layout. */
export function parseCsv(text: string): Row[] {
  const rows = cells(text.replace(/^\ufeff/, ''));
  for (let h = 0; h < Math.min(rows.length, 30); h++) {
    const names = rows[h]!.map((c) => c.trim().toLowerCase());
    const find = (...res: RegExp[]) => { for (const r of res) { const i = names.findIndex((n) => r.test(n)); if (i >= 0) return i; } return -1; };
    const date = find(/^transaction date/, /^date/, /date/), desc = find(/^description/, /description|narrative|details/, /reference/);
    const out = find(/money out|debit|paid out/), inn = find(/money in|credit|paid in/), amt = find(/^amount/, /amount/), fee = find(/^fees?\b/), bal = find(/balance/);
    if (date < 0 || desc < 0 || (out < 0 && amt < 0)) continue;
    const at = (r: string[], i: number) => (i < 0 ? null : readMoney(r[i] ?? ''));
    return rows.slice(h + 1).flatMap((r) => {
      const d = readDate(r[date] ?? '');
      if (!d) return [];
      const amount = (out >= 0 ? Math.abs(at(r, out) ?? 0) - Math.abs(at(r, inn) ?? 0) : -(at(r, amt) ?? 0)) + Math.abs(at(r, fee) ?? 0);
      return amount ? [{ date: d, desc: (r[desc] ?? '').trim(), amount, balance: at(r, bal) }] : [];
    });
  }
  return [];
}

/** Lines from a PDF, with a tab wherever there was a column gap. */
export function parseLines(lines: string[]): Row[] {
  const out: Row[] = []; let prev: number | null = null;
  const opening = lines.map((l) => /opening balance:?\s*(.+)$/i.exec(l)?.[1]).find(Boolean);
  if (opening) prev = readMoney(opening.split('\t')[0]!);
  for (const line of lines) {
    let rest = line.trim(); const first = /^\S+/.exec(rest)?.[0] ?? '';
    let date = readDate(first);
    if (!date) continue;
    rest = rest.slice(first.length).trim();
    const second = /^\S+/.exec(rest)?.[0] ?? '', d2 = readDate(second);
    if (d2) { date = d2; rest = rest.slice(second.length).trim(); } // the day it happened, not the day it was posted
    const cols = rest.split('\t').map((c) => c.trim()).filter(Boolean), nums: number[] = [];
    while (cols.length) {
      // A number can share a cell with the text when the columns sit close together.
      const m = /(?:^|\s)(-?\s?R?\s?\d{1,3}(?:[ \u00a0]\d{3})*\.\d{2}|-?\d+\.\d{2})$/.exec(cols.at(-1)!);
      if (!m) break;
      nums.unshift(readMoney(m[1]!)!);
      const text = cols.pop()!.slice(0, m.index).trim();
      if (text) { cols.push(text); }
    }
    if (nums.length < 2 || !cols.length) continue;
    const balance = nums.at(-1)!, moves = nums.slice(0, -1);
    const change = prev === null ? null : balance - prev, size = moves.reduce((n, x) => n + Math.abs(x), 0), signed = moves.reduce((n, x) => n + x, 0);
    // The running balance is the most reliable sign of which way the money went.
    const amount = change !== null && (Math.abs(change) === size || change === signed) ? -change : -signed;
    prev = balance;
    if (amount) out.push({ date, desc: cols[0]!, amount, balance });
  }
  return out;
}
export class NeedsPassword extends Error {}
export async function parsePdf(bytes: Uint8Array, password?: string): Promise<Row[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.min.mjs');
  const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: bytes, password, useWasm: false, disableFontFace: true });
  try {
    const doc = await task.promise, lines: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n), { items } = await page.getTextContent();
      const byLine: { y: number; bits: { x: number; end: number; h: number; s: string }[] }[] = [];
      for (const it of items) {
        if (!('str' in it) || !it.str.trim()) continue;
        const x = it.transform[4] as number, y = it.transform[5] as number;
        let l = byLine.find((b) => Math.abs(b.y - y) < 2.5);
        if (!l) byLine.push((l = { y, bits: [] }));
        l.bits.push({ x, end: x + it.width, h: it.height || 8, s: it.str });
      }
      for (const l of byLine.sort((a, b) => b.y - a.y)) {
        let s = '', end = 0;
        for (const b of l.bits.sort((a, c) => a.x - c.x)) { const gap = b.x - end; s += !s ? b.s : gap > b.h * 0.7 ? `\t${b.s}` : gap > b.h * 0.12 ? ` ${b.s}` : b.s; end = b.end; }
        lines.push(s);
      }
    }
    return parseLines(lines);
  } catch (e) {
    if ((e as Error).name === 'PasswordException') throw new NeedsPassword();
    throw e;
  } finally { task.destroy(); }
}

/** The shop's name without card numbers and references, so next month's visit matches. */
export const merchant = (desc: string) => desc.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[*_]/g, ' ').replace(/\S*\d\S*/g, ' ').replace(/[^\p{L}& ]/gu, ' ').trim().split(/\s+/).slice(0, 3).join(' ');
const GUESSES: [RegExp, string][] = [
  [/\bdates?\b|date night|flowers?|florist|netflorist|anniversary|valentine/i, 'flowers'], [/girlfriend|boyfriend|partner|\blove\b|wedding/i, 'heart'],
  [/hockey/i, 'hockey'], [/climb|boulder|cityrock/i, 'climbing'], [/barber|\bhair|salon|sorbet|\bspa\b/i, 'selfcare'],
  [/uber ?\*? ?eats|mr ?d\b|kfc|nando|mcdonald|steers|burger|pizza|restaurant|cafe|coffee|vida e|kauai|bootlegger/i, 'food'],
  [/checkers|pick ?n ?pay|\bpnp\b|woolworths|\bspar\b|superspar|shoprite|food lover|boxer/i, 'cart'],
  [/uber|bolt|engen|shell|\bbp\b|caltex|sasol|astron|total ?energies|parking|gautrain|myciti/i, 'car'],
  [/netflix|spotify|showmax|youtube|apple\.com|google|disney|icloud|microsoft|openai|anthropic|claude/i, 'repeat'],
  [/clicks|dis-?chem|pharmac|dr\b|dentist/i, 'health'],
  [/vodacom|mtn|telkom|cell ?c|rain\b|airtime|afrihost|data bundle/i, 'phone'],
  [/ster.?kinekor|nu metro|quicket|steam|playstation|webtickets/i, 'fun'],
  [/takealot|mr ?price|h&m|zara|cotton on|superbalist|sportsmans/i, 'clothes'],
  [/gym|virgin active|planet fitness/i, 'gym'], [/electric|prepaid elec|eskom/i, 'power'], [/insur|outsurance|discovery/i, 'shield'],
];
export function suggest(d: Data, desc: string): string | null {
  const known = d.rules[merchant(desc)], live = d.categories.filter((c) => !c.archived);
  if (known && live.some((c) => c.id === known)) return known;
  const found = GUESSES.find(([r]) => r.test(desc))?.[1], has = (i?: string) => live.some((c) => c.icon === i);
  const icon = !has(found) && (found === 'hockey' || found === 'climbing') ? 'sport' : found;
  return live.find((c) => c.icon === icon)?.id ?? null;
}
export interface Review extends Row { ref: string; include: boolean; why: '' | 'imported' | 'added' | 'in'; categoryId: string | null }
/** Decides what to bring in: skips rows from earlier imports, ones already typed in, and money coming in. */
export function review(d: Data, rows: Row[]): Review[] {
  const refs = new Set(d.txs.map((t) => t.ref).filter(Boolean)), seen = new Map<string, number>();
  const typed = d.txs.filter((t) => t.source === 'quick' || t.source === 'tick' || t.source === 'use' || (t.source === 'put' && !t.ref)).map((t) => ({ ...t }));
  return rows.map((r) => {
    const base = `${r.date}|${r.amount}|${r.desc}|${r.balance ?? ''}`, n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    const ref = n ? `${base}|${n}` : base;
    let why: Review['why'] = '';
    if (refs.has(ref)) why = 'imported';
    else if (r.amount < 0) why = 'in';
    else {
      const i = typed.map((t, k) => ({ k, gap: t.amount === r.amount ? Math.abs(dayDiff(t.date, r.date)) : 99 })).sort((a, b) => a.gap - b.gap)[0];
      if (i && i.gap <= 3) { why = 'added'; typed.splice(i.k, 1); }
    }
    return { ...r, ref, include: !why, why, categoryId: suggest(d, r.desc) };
  });
}
export const spans = (rows: Row[], p: Period) => rows.some((r) => r.date >= p.start && r.date <= p.end);
const WORDS: [RegExp, string][] = [
  [/insur/i, 'shield'], [/alcohol|\bbeers?\b|\bwine\b|\bdrinks?\b|\bbooze\b|\bpub\b|\bliquor\b/i, 'beer'], [/nicotine|\bvelos?\b|\bzyn\b|\bsnus\b|\bpouches\b/i, 'pouches'],
  [/\b(rent|bond|home|house|levies|levy|flat)\b/i, 'home'], [/grocer|supermarket/i, 'cart'], [/petrol|fuel|transport|\bcar\b|taxi|bus\b|train/i, 'car'], [/wi-?fi|internet|fibre/i, 'wifi'],
  [/holiday|vacation|\btrip\b|travel|flight/i, 'travel'], [/\bpets?\b|\bdogs?\b|\bcats?\b|\bvet\b/i, 'pet'], [/stud(y|ies)|course|school|univers|\bbooks?\b|tuition/i, 'study'], [/gift|birthday|christmas|present/i, 'gift'],
  [/invest|shares|unit trust|\betfs?\b|retire/i, 'growth'], [/saving|emergency|rainy/i, 'piggy'], [/bank|fees/i, 'bank'], [/medical|doctor|health|medic/i, 'health'], [/eating out|takeaway|lunch|dinner|\bfood\b/i, 'food'],
  [/phone|\bdata\b|\bcell/i, 'phone'], [/subscription|stream/i, 'repeat'], [/cloth|shoes/i, 'clothes'], [/repair|maint|service/i, 'repair'], [/sport|soccer|football|rugby|tennis|cricket|padel|golf|running/i, 'sport'], [/\bfun\b|entertain|movie|gam(es?|ing)\b/i, 'fun'], [/self.?care|beauty|nails/i, 'selfcare'],
];
/** An icon that fits a category's name. */
export const iconFor = (name: string) => (WORDS.find(([r]) => r.test(name)) ?? GUESSES.find(([r]) => r.test(name)))?.[1] ?? null;
