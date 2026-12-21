// Chinese numerals: digits → hanzi (plain, financial 大写, money, percent, digit-by-digit), hanzi → digits.

const D = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const DF = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
const U = ['', '十', '百', '千'];
const UF = ['', '拾', '佰', '仟'];

export interface CnOpts { formal?: boolean; liang?: boolean }

/** Integer (as a digit string, no sign) to Chinese. Works for any length via 万 / 亿 recursion. */
export function intToCn(digits: string, o: CnOpts = {}, top = true): string {
  digits = digits.replace(/^0+(?=\d)/, '');
  if (digits === '0') return '零';
  const n = digits.length;
  if (n > 8) {
    const hi = digits.slice(0, n - 8), lo = digits.slice(n - 8);
    return lia(intToCn(hi, o, top), o) + '亿' + tail(lo, o);
  }
  if (n > 4) {
    const hi = digits.slice(0, n - 4), lo = digits.slice(n - 4);
    return lia(intToCn(hi, o, top), o) + '万' + tail(lo, o);
  }
  return section(digits, o, top);
}

const lia = (h: string, o: CnOpts) => (o.liang && !o.formal && h === '二' ? '两' : h);

/** The lower part after 万/亿: empty if all zeros, a leading 零 if it does not fill its width. */
function tail(lo: string, o: CnOpts): string {
  if (/^0+$/.test(lo)) return '';
  const lead = lo.length - lo.replace(/^0+/, '').length;
  const body = intToCn(lo.replace(/^0+/, ''), o, false);
  return (lead > 0 ? '零' : '') + body;
}

/** 1–4 digits. */
function section(s: string, o: CnOpts, top: boolean): string {
  const d = o.formal ? DF : D, u = o.formal ? UF : U;
  let out = '';
  let zero = false;
  for (let i = 0; i < s.length; i++) {
    const v = +s[i];
    const place = s.length - 1 - i;
    if (v === 0) { zero = true; continue; }
    if (zero && out) out += d[0];
    zero = false;
    let digit = d[v];
    if (!o.formal && v === 2 && o.liang && place >= 2 && i === 0) digit = '两';
    if (!o.formal && v === 1 && place === 1 && top && i === 0 && s.length === 2) digit = '';
    out += digit + u[place];
  }
  return out;
}

export function decToCn(digits: string, o: CnOpts = {}): string {
  return [...digits].map((c) => (o.formal ? DF : D)[+c]).join('');
}

/** Any number string: "-1234.05" → 负一千二百三十四点零五 */
export function numToCn(raw: string, o: CnOpts = {}): string {
  const neg = raw.startsWith('-');
  const [i, f] = raw.replace('-', '').split('.');
  let s = intToCn(i || '0', o);
  if (f !== undefined && f !== '') s += '点' + decToCn(f, o);
  return (neg ? '负' : '') + s;
}

/** Money: spoken (块/毛/分) and written (元/角/分), plus cheque style 大写. */
export function moneyToCn(raw: string): { spoken: string; written: string; formal: string } {
  const [i, f = ''] = raw.replace('-', '').split('.');
  const jiao = +(f[0] || 0), fen = +(f[1] || 0);
  const yuan = intToCn(i || '0', { liang: true });
  const yuanW = intToCn(i || '0');
  const yuanF = intToCn(i || '0', { formal: true });
  const iz = /^0*$/.test(i);
  const spoken = (iz && (jiao || fen) ? '' : (yuan === '二' ? '两' : yuan) + '块') + (jiao ? (jiao === 2 ? '两' : D[jiao]) + '毛' : fen && !iz ? '零' : '') + (fen ? (fen === 2 ? '两' : D[fen]) + (jiao ? '' : '分') : '');
  const written = (iz && (jiao || fen) ? '' : yuanW + '元') + (jiao ? D[jiao] + '角' : fen && !iz ? '零' : '') + (fen ? D[fen] + '分' : '') + (!jiao && !fen ? '整' : '');
  const formal = (iz && (jiao || fen) ? '' : yuanF + '圆') + (jiao ? DF[jiao] + '角' : fen && !iz ? '零' : '') + (fen ? DF[fen] + '分' : '') + (!jiao && !fen ? '整' : '');
  return { spoken: spoken.replace(/块$/, '块'), written, formal };
}

export function percentToCn(raw: string): string { return '百分之' + numToCn(raw); }

/** Phone numbers, years, rooms, bus lines: every digit separately; 1 can be 幺. */
export function digitsToCn(raw: string, yao: boolean): string {
  return [...raw.replace(/\D/g, '')].map((c) => (c === '1' && yao ? '幺' : D[+c])).join('');
}

/** News style: 123456789 → 1.23亿; 45000 → 4.5万. */
export function newsStyle(raw: string): string | null {
  const n = Number(raw);
  if (!Number.isFinite(n) || Math.abs(n) < 10000) return null;
  const fmt = (x: number) => (Math.round(x * 100) / 100).toString();
  if (Math.abs(n) >= 1e12) return fmt(n / 1e12) + '万亿';
  if (Math.abs(n) >= 1e8) return fmt(n / 1e8) + '亿';
  return fmt(n / 1e4) + '万';
}

const PY: Record<string, string> = {
  零: 'líng', 一: 'yī', 二: 'èr', 两: 'liǎng', 三: 'sān', 四: 'sì', 五: 'wǔ', 六: 'liù', 七: 'qī', 八: 'bā', 九: 'jiǔ', 十: 'shí', 百: 'bǎi', 千: 'qiān', 万: 'wàn', 亿: 'yì',
  点: 'diǎn', 负: 'fù', 之: 'zhī', 分: 'fēn', 元: 'yuán', 块: 'kuài', 角: 'jiǎo', 毛: 'máo', 整: 'zhěng', 幺: 'yāo',
  壹: 'yī', 贰: 'èr', 叁: 'sān', 肆: 'sì', 伍: 'wǔ', 陆: 'liù', 柒: 'qī', 捌: 'bā', 玖: 'jiǔ', 拾: 'shí', 佰: 'bǎi', 仟: 'qiān', 圆: 'yuán',
};
export function cnPinyin(s: string): string[] { return [...s].map((c) => PY[c] || c); }

// ---------- hanzi → digits ----------
const VAL: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 幺: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 壹: 1, 贰: 2, 叁: 3, 肆: 4, 伍: 5, 陆: 6, 柒: 7, 捌: 8, 玖: 9, 貳: 2, 參: 3, 陸: 6 };
const UNIT: Record<string, number> = { 十: 10, 拾: 10, 百: 100, 佰: 100, 千: 1000, 仟: 1000 };

function parseSmall(s: string): bigint {
  // up to 千, may start with 十
  let total = 0n, cur = -1n;
  for (const c of s) {
    if (c in VAL) cur = BigInt(VAL[c]);
    else if (c in UNIT) { total += (cur < 0n ? 1n : cur) * BigInt(UNIT[c]); cur = -1n; }
  }
  if (cur > 0n) total += cur;
  return total;
}
function parseInt2(s: string): bigint {
  const yi = s.lastIndexOf('亿');
  if (yi >= 0) return parseInt2(s.slice(0, yi) || '一') * 100000000n + parseInt2(s.slice(yi + 1));
  const wan = s.lastIndexOf('万') >= 0 ? s.lastIndexOf('万') : s.lastIndexOf('萬');
  if (wan >= 0) return parseInt2(s.slice(0, wan) || '一') * 10000n + parseSmall(s.slice(wan + 1));
  // pure digit string like 二零二六
  if (s.length > 1 && [...s].every((c) => c in VAL)) return BigInt([...s].map((c) => VAL[c]).join(''));
  return parseSmall(s);
}
/** Parse a Chinese numeral; returns a digit string or null. */
export function cnToNum(input: string): string | null {
  let s = input.trim().replace(/\s/g, '').replace(/[整圆元块]$/, '');
  if (!s) return null;
  let pct = false, neg = false;
  if (s.startsWith('百分之')) { pct = true; s = s.slice(3); }
  if (s.startsWith('负')) { neg = true; s = s.slice(1); }
  if (!/^[零〇一幺二两三四五六七八九十百千万萬亿壹贰貳叁參肆伍陆陸柒捌玖拾佰仟点]+$/.test(s)) return null;
  const [i, f] = s.split('点');
  const int = i ? parseInt2(i).toString() : '0';
  const dec = f ? [...f].map((c) => VAL[c] ?? '').join('') : '';
  return (neg ? '-' : '') + int + (dec ? '.' + dec : '') + (pct ? '%' : '');
}

/** Group digits by 4 (Chinese style) for the explanation. */
export function groups4(digits: string): string[] {
  const out: string[] = [];
  for (let i = digits.length; i > 0; i -= 4) out.unshift(digits.slice(Math.max(0, i - 4), i));
  return out;
}
export const GROUP_UNIT = ['', '万', '亿', '万亿'];
