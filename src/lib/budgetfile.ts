/** Reads a budget someone made in a spreadsheet. Everything happens on the phone. */
import type { Kind } from './budget';
import { cells, iconFor, readMoney } from './statement';

export interface BudgetLine { name: string; amount: number; kind: Kind; icon: string; include: boolean; /** Names of categories to put inside it. */ parts: string[]; /** Gets whatever isn't planned. */ flow: boolean; keep: boolean; /** For goals and yearly costs. 0 means no target. */ target: number }
export interface BudgetFile { lines: BudgetLine[]; /** Take-home pay, if the file names it. */ income: number | null }

/** The files inside a zip, unpacked as text. */
async function unzip(bytes: Uint8Array): Promise<Map<string, string>> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), out = new Map<string, string>();
  let end = bytes.length - 22; while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a zip');
  for (let n = v.getUint16(end + 10, true), at = v.getUint32(end + 16, true); n > 0; n--) {
    const method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), full = v.getUint32(at + 24, true), name = v.getUint16(at + 28, true), head = v.getUint32(at + 42, true);
    const path = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name));
    if (/\.(xml|rels)$/.test(path) && full < 2e7) {
      const from = head + 30 + v.getUint16(head + 26, true) + v.getUint16(head + 28, true), raw = bytes.slice(from, from + size);
      out.set(path, method ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : new TextDecoder().decode(raw));
    }
    at += 46 + name + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out;
}
const plain = (s: string) => s.replace(/&#(x?)([\da-f]+);/gi, (_, x: string, n: string) => String.fromCodePoint(parseInt(n, x ? 16 : 10))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const texts = (xml: string) => plain([...xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([^<]*)<\/(?:\w+:)?t>/g)].map((m) => m[1]!).join(''));
/** Every sheet of an Excel file as rows of text. */
export async function readXlsx(bytes: Uint8Array): Promise<string[][][]> {
  const files = await unzip(bytes), shared = [...(files.get('xl/sharedStrings.xml') ?? '').matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map((m) => texts(m[1]!));
  const paths = [...files.keys()].filter((k) => /^xl\/worksheets\/[^/]+\.xml$/.test(k)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
  return paths.map((path) => {
    const rows: string[][] = [];
    for (const m of files.get(path)!.matchAll(/<(?:\w+:)?c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const ref = /\br="([A-Z]+)(\d+)"/.exec(m[1]!), type = /\bt="(\w+)"/.exec(m[1]!)?.[1], body = m[2] ?? '';
      if (!ref) continue;
      const col = [...ref[1]!].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1, row = Number(ref[2]) - 1, val = /<(?:\w+:)?v>([^<]*)</.exec(body)?.[1] ?? '';
      if (row > 5000 || col > 200) continue;
      // A number can come with more decimals than money has.
      const text = type === 's' ? shared[Number(val)] ?? '' : type === 'inlineStr' ? texts(body) : type === 'str' ? plain(val) : val && !type ? String(Math.round(Number(val) * 100) / 100) : plain(val);
      (rows[row] ??= [])[col] = text;
    }
    return Array.from(rows, (r) => Array.from(r ?? [], (c) => c ?? ''));
  });
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const TAXFREE = /tax.?free|tfsa/i, SAVE = /sav|invest|unit trust|etf|retire/i, GOAL = /emergency|\bfund\b|\bgoal|\bland\b|deposit|holiday|vacation|\btrip\b/i;
const YEARLY = /licen[cs]e|yearly|annual|membership|hockey|\bclub\b|tyres|car service/i, BILL = /\brent\b|bond|loan|medical|insur|gap cover|subscri|netflix|spotify|claude|chatgpt|\bpro\b|phone|\bdata\b|internet|wi-?fi|fibre|\bgym\b|lev(y|ies)|electric|school fees|family/i;
function guess(name: string, type: string): Kind {
  const save = /sav|invest/i.test(type);
  if (TAXFREE.test(name)) return 'save';
  if (GOAL.test(name) && (save || !/^(need|want|bill|everyday)/i.test(type))) return 'goal';
  if (save || (!type && SAVE.test(name))) return 'save';
  if (/bill|fixed/i.test(type)) return 'bill';
  return YEARLY.test(name) ? 'yearly' : BILL.test(name) ? 'bill' : 'everyday';
}
const amountOf = (s: string) => { const n = readMoney(s.replace(/zar/i, '')); return n === null ? null : n; };

function fromRows(rows: string[][]): (BudgetFile & { score: number }) | null {
  let h = -1, name = 0, amt = -1, type = -1, note = -1;
  for (let i = 0; i < Math.min(rows.length, 40) && h < 0; i++) {
    const r = rows[i]!.map((c) => c.trim().toLowerCase()), find = (re: RegExp) => r.findIndex((c) => re.test(c));
    const n = find(/^(item|name|category|expense|description|what|budget item)s?$/), a = [/per month|monthly|a month/, /^(amount|budget|budgeted|planned|plan|cost)$/, /amount|budget|planned|cost/].map(find).find((x) => x >= 0 && x !== n) ?? -1;
    if (n >= 0 && a >= 0) { h = i; name = n; amt = a; type = find(/^(type|kind|group|class)$/); note = find(/^notes?$|comment/); }
  }
  if (h < 0) {
    // No headings: a column of names with a column of amounts beside it.
    for (let c = 1; c < 8 && amt < 0; c++) if (rows.filter((r) => r[c - 1]?.trim() && amountOf(r[c - 1]!) === null && amountOf(r[c] ?? '') !== null).length >= 3) { amt = c; name = c - 1; }
    if (amt < 0) return null;
  }
  const lines: BudgetLine[] = []; let income: number | null = null;
  rows.forEach((r, i) => {
    const label = (r[name] ?? '').trim(), amount = amountOf(r[amt] ?? '');
    if (!label || amount === null) return;
    if (/paid into|take.?home|net (pay|salary|income)|^(salary|pay|income)\b/i.test(label)) { income ??= amount; return; }
    if (i <= h || amount < 0 || /^(sub)?-?\s?(total|sum|balance|needs|wants|savings|left|remaining)\b/i.test(label)) return;
    const t = type < 0 ? '' : (r[type] ?? ''), kind = guess(label, t), rest = /whatever is left|what'?s left|remainder|the rest/i.test(`${label} ${note < 0 ? '' : r[note] ?? ''}`);
    const line = (n: string, k: Kind, more: Partial<BudgetLine> = {}): BudgetLine => ({ name: cap(n.trim()).slice(0, 40), amount, kind: k, icon: (TAXFREE.test(n) ? 'shield' : iconFor(n)) ?? (k === 'save' || k === 'goal' ? 'piggy' : 'dot'), include: amount > 0, parts: [], flow: rest && (k === 'save' || k === 'goal'), keep: k === 'everyday' && /gift|cloth/i.test(n), target: k === 'yearly' ? amount * 12 : 0, ...more });
    const steps = label.split(/,?\s+then\s+/i), bits = label.split(/,|\s+and\s+|\s*&\s*/i).map((x) => x.trim()).filter(Boolean);
    // "Emergency fund, then land" is two goals in that order.
    if (steps.length > 1 && (kind === 'goal' || kind === 'save')) steps.forEach((x, j) => lines.push(line(x, 'goal', { flow: true, amount: j ? 0 : amount, include: true })));
    // "Lunches, eating out and fun" is Fun with the others inside it.
    else if (kind === 'everyday' && bits.length > 1 && bits.some((x) => /^fun$/i.test(x))) lines.push(line('Fun', 'everyday', { parts: bits.filter((x) => !/^fun$/i.test(x)).map(cap) }));
    else lines.push(line(label, kind));
  });
  if (lines.length < 2) return null;
  // Three months of needs and wants is a common emergency fund.
  const spending = lines.filter((l) => l.include && !['save', 'goal'].includes(l.kind)).reduce((n, l) => n + l.amount, 0);
  for (const l of lines) if (l.kind === 'goal' && /emergency/i.test(l.name)) l.target = spending * 3;
  return { lines, income, score: lines.length + (type >= 0 ? 100 : 0) + (h >= 0 ? 50 : 0) };
}
/** Finds the budget in a file or in pasted cells. */
export async function readBudget(src: Uint8Array | string): Promise<BudgetFile | null> {
  const zip = typeof src !== 'string' && src[0] === 0x50 && src[1] === 0x4b, text = typeof src === 'string' ? src : zip ? '' : new TextDecoder().decode(src);
  const sheets = zip ? await readXlsx(src) : [cells(text.replace(/^\ufeff/, ''))];
  const best = sheets.map(fromRows).filter((x) => x !== null).sort((a, b) => b.score - a.score)[0];
  return best ? { lines: best.lines, income: best.income } : null;
}
