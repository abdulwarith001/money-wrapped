import type { BankId, BankMeta } from '../../types/statement';

export const BANK_REGISTRY: Record<BankId, BankMeta> = {
  opay: {
    id: 'opay',
    name: 'OPay',
    shortName: 'OPay',
    accent: '#00B87C',
    accentSoft: '#E6F9F2',
    badgeText: '#007A52',
  },
  kuda: {
    id: 'kuda',
    name: 'Kuda Bank',
    shortName: 'Kuda',
    accent: '#40196D',
    accentSoft: '#F3EDFA',
    badgeText: '#40196D',
  },
  gtbank: {
    id: 'gtbank',
    name: 'GTBank',
    shortName: 'GTBank',
    accent: '#E04403',
    accentSoft: '#FFF0EA',
    badgeText: '#B83600',
  },
  access: {
    id: 'access',
    name: 'Access Bank',
    shortName: 'Access',
    accent: '#FF6B00',
    accentSoft: '#FFF3E8',
    badgeText: '#C25100',
  },
  zenith: {
    id: 'zenith',
    name: 'Zenith Bank',
    shortName: 'Zenith',
    accent: '#D91A21',
    accentSoft: '#FDECEC',
    badgeText: '#A81217',
  },
  uba: {
    id: 'uba',
    name: 'UBA',
    shortName: 'UBA',
    accent: '#D61F26',
    accentSoft: '#FDECEC',
    badgeText: '#A6161B',
  },
  palmpay: {
    id: 'palmpay',
    name: 'PalmPay',
    shortName: 'PalmPay',
    accent: '#6C3CE9',
    accentSoft: '#F1ECFD',
    badgeText: '#5024C4',
  },
  moniepoint: {
    id: 'moniepoint',
    name: 'Moniepoint',
    shortName: 'Moniepoint',
    accent: '#0361F0',
    accentSoft: '#EBF3FF',
    badgeText: '#0249B8',
  },
  firstbank: {
    id: 'firstbank',
    name: 'FirstBank',
    shortName: 'FirstBank',
    accent: '#003B65',
    accentSoft: '#E9F1F7',
    badgeText: '#003B65',
  },
  generic: {
    id: 'generic',
    name: 'Bank Statement',
    shortName: 'Universal',
    accent: '#0F62FE',
    accentSoft: '#EDF5FF',
    badgeText: '#0043CE',
  },
};

export function detectBankFromText(text: string, fileName = ''): BankId {
  const sample = `${fileName} ${text.slice(0, 6000)}`.toLowerCase();
  const headerSlice = `${fileName} ${text.slice(0, 900)}`.toLowerCase();

  // 1. High-confidence structural & issuer signatures (never fooled by transfer narrations mentioning another bank)
  if (
    sample.includes('kuda mf bank') ||
    sample.includes('kuda microfinance') ||
    sample.includes('kuda technologies') ||
    (sample.includes('money in') && sample.includes('money out') && /to\s*\/\s*from/.test(sample))
  ) {
    return 'kuda';
  }
  if (
    sample.includes('ubagroup') ||
    sample.includes('call-uba') ||
    sample.includes("africa's global bank") ||
    sample.includes('chat with leo') ||
    headerSlice.includes('united bank for africa')
  ) {
    return 'uba';
  }
  if (
    headerSlice.includes('opay digital') ||
    headerSlice.includes('paycom') ||
    (sample.includes('trans. time') && sample.includes('balance after')) ||
    (sample.includes('wallet account') && sample.includes('debit count')) ||
    (sample.includes('trans. time') && sample.includes('debit/credit')) ||
    fileName.toLowerCase().includes('opay')
  ) {
    return 'opay';
  }
  if (headerSlice.includes('guaranty trust') || headerSlice.includes('gtbank') || headerSlice.includes('gtco')) {
    return 'gtbank';
  }
  if (headerSlice.includes('access bank') || headerSlice.includes('accessbank')) {
    return 'access';
  }
  if (headerSlice.includes('zenith bank') || headerSlice.includes('zenithbank')) {
    return 'zenith';
  }
  if (/\buba\b/.test(headerSlice)) {
    return 'uba';
  }
  if (
    sample.includes('palmpay.com') ||
    sample.includes('support@palmpay') ||
    sample.includes('digital finance that fits your life') ||
    (sample.includes('transaction detail') &&
      sample.includes('money in') &&
      sample.includes('money out') &&
      sample.includes('transaction id')) ||
    sample.includes('cashbox auto save') ||
    headerSlice.includes('palmpay') ||
    fileName.toLowerCase().includes('palmpay')
  ) {
    return 'palmpay';
  }
  if (headerSlice.includes('moniepoint') || sample.includes('moniepoint mfb') || sample.includes('moniepoint microfinance')) {
    return 'moniepoint';
  }
  if (headerSlice.includes('first bank') || headerSlice.includes('firstbank')) {
    return 'firstbank';
  }

  // 2. Broader fallback check on full sample if issuer name appeared later (e.g. footer)
  if (sample.includes('kuda')) return 'kuda';
  if (sample.includes('opay') || sample.includes('owealth')) return 'opay';
  if (sample.includes('guaranty trust') || sample.includes('gtbank')) return 'gtbank';
  if (sample.includes('access bank')) return 'access';
  if (sample.includes('zenith bank')) return 'zenith';
  if (sample.includes('united bank for africa')) return 'uba';
  if (sample.includes('palmpay')) return 'palmpay';
  if (sample.includes('moniepoint')) return 'moniepoint';
  if (sample.includes('first bank')) return 'firstbank';
  return 'generic';
}

export function detectCurrency(text: string): { code: string; symbol: string } {
  const sample = text.slice(0, 8000);
  if (sample.includes('₦') || /\bNGN\b/i.test(sample) || /naira/i.test(sample)) {
    return { code: 'NGN', symbol: '₦' };
  }
  if (sample.includes('£') || /\bGBP\b/i.test(sample)) {
    return { code: 'GBP', symbol: '£' };
  }
  if (sample.includes('€') || /\bEUR\b/i.test(sample)) {
    return { code: 'EUR', symbol: '€' };
  }
  if (sample.includes('$') || /\bUSD\b/i.test(sample)) {
    return { code: 'USD', symbol: '$' };
  }
  if (/\bGHS\b/i.test(sample) || sample.includes('₵')) {
    return { code: 'GHS', symbol: '₵' };
  }
  if (/\bKES\b/i.test(sample)) {
    return { code: 'KES', symbol: 'KSh' };
  }
  // Default to NGN for Nigerian banks if symbol wasn't explicit
  const bank = detectBankFromText(text);
  if (bank !== 'generic') {
    return { code: 'NGN', symbol: '₦' };
  }
  return { code: 'NGN', symbol: '₦' };
}

export function parseAmount(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const str = String(raw).trim();
  if (!str || str === '-' || str === '--' || str === 'N/A' || str === 'nil') {
    return null;
  }

  let negative = false;
  let cleaned = str;

  // Accounting negatives: (1,500.00)
  if (/^\(.*\)$/.test(cleaned)) {
    negative = true;
    cleaned = cleaned.slice(1, -1);
  }
  if (cleaned.startsWith('-') || cleaned.endsWith('-')) {
    negative = true;
  }
  if (/\bDR\b/i.test(cleaned)) {
    negative = true;
  }

  // Strip currency symbols, letters, whitespace, plus/minus signs
  cleaned = cleaned
    .replace(/[₦$£€₵,]/g, '')
    .replace(/\b(NGN|USD|GBP|EUR|GHS|KES|CR|DR|NAIRA)\b/gi, '')
    .replace(/[+\-\s]/g, '');

  if (!cleaned || !/^\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }

  const value = Number.parseFloat(cleaned);
  if (!Number.isFinite(value)) return null;
  return negative ? -Math.abs(value) : value;
}

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

export interface ParsedDateResult {
  date: Date;
  hasTime: boolean;
}

/**
 * Inspects a list of raw date strings from one statement to determine whether
 * ambiguous numeric dates (e.g. 01/04/2025) are MM/DD/YYYY (US/PalmPay) or DD/MM/YYYY (NG/UK/EU).
 */
export function detectPreferMDY(samples: string[]): boolean {
  let mdyEvidence = 0;
  let dmyEvidence = 0;

  for (const raw of samples) {
    const m = raw.match(/(?:^|\s)(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
    if (!m) continue;
    const first = Number.parseInt(m[1], 10);
    const second = Number.parseInt(m[2], 10);
    if (first > 12 && second <= 12) dmyEvidence++;
    else if (second > 12 && first <= 12) mdyEvidence++;
  }

  return mdyEvidence > dmyEvidence;
}

export function parseDate(raw: unknown, preferMDY = false): ParsedDateResult | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const hasTime = raw.getHours() !== 0 || raw.getMinutes() !== 0 || raw.getSeconds() !== 0;
    return { date: raw, hasTime };
  }

  // Excel serial date (days since 1899-12-30)
  if (typeof raw === 'number' && raw > 25000 && raw < 65000) {
    const ms = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      const hasTime = raw % 1 !== 0;
      return { date: d, hasTime };
    }
  }

  const str = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!str || str.length < 6) return null;

  // Extract optional time (HH:MM:SS or HH:MM with optional AM/PM)
  let hours = 0;
  let minutes = 0;
  let seconds = 0;
  let hasTime = false;

  const timeMatch = str.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i);
  if (timeMatch) {
    hasTime = true;
    hours = Number.parseInt(timeMatch[1], 10);
    minutes = Number.parseInt(timeMatch[2], 10);
    seconds = timeMatch[3] ? Number.parseInt(timeMatch[3], 10) : 0;
    const meridiem = timeMatch[4]?.toUpperCase();
    if (meridiem === 'PM' && hours < 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
  }

  // 1. OPay style: "2025 Jan 15" or "2025-Jan-15"
  const ymdAlpha = str.match(/(\d{4})[\s\-/]([A-Za-z]{3,9})[\s\-/](\d{1,2})/);
  if (ymdAlpha) {
    const year = Number.parseInt(ymdAlpha[1], 10);
    const month = MONTHS[ymdAlpha[2].toLowerCase()];
    const day = Number.parseInt(ymdAlpha[3], 10);
    if (month !== undefined && day >= 1 && day <= 31) {
      return { date: new Date(year, month, day, hours, minutes, seconds), hasTime };
    }
  }

  // 2. "15 Jan 2025" / "15-Jan-2025" / "15-Jan-25"
  const dmyAlpha = str.match(/(\d{1,2})[\s\-/]([A-Za-z]{3,9})[\s\-/,]+(\d{2,4})/);
  if (dmyAlpha) {
    const day = Number.parseInt(dmyAlpha[1], 10);
    const month = MONTHS[dmyAlpha[2].toLowerCase()];
    let year = Number.parseInt(dmyAlpha[3], 10);
    if (year < 100) year += 2000;
    if (month !== undefined && day >= 1 && day <= 31) {
      return { date: new Date(year, month, day, hours, minutes, seconds), hasTime };
    }
  }

  // 3. "Jan 15, 2025" / "January 15 2025"
  const mdyAlpha = str.match(/([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{2,4})/);
  if (mdyAlpha) {
    const month = MONTHS[mdyAlpha[1].toLowerCase()];
    const day = Number.parseInt(mdyAlpha[2], 10);
    let year = Number.parseInt(mdyAlpha[3], 10);
    if (year < 100) year += 2000;
    if (month !== undefined && day >= 1 && day <= 31) {
      return { date: new Date(year, month, day, hours, minutes, seconds), hasTime };
    }
  }

  // 4. ISO YYYY-MM-DD or YYYY/MM/DD
  const iso = str.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    const year = Number.parseInt(iso[1], 10);
    const month = Number.parseInt(iso[2], 10) - 1;
    const day = Number.parseInt(iso[3], 10);
    if (month >= 0 && month <= 11 && day >= 1 && day <= 31) {
      return { date: new Date(year, month, day, hours, minutes, seconds), hasTime };
    }
  }

  // 5. DD/MM/YYYY or MM/DD/YYYY (auto-guided by preferMDY, with unambiguous >12 override)
  const dmyNum = str.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (dmyNum) {
    const first = Number.parseInt(dmyNum[1], 10);
    const second = Number.parseInt(dmyNum[2], 10);
    let year = Number.parseInt(dmyNum[3], 10);
    if (year < 100) year += 2000;

    let day: number;
    let month: number;

    if (second > 12 && first <= 12) {
      // Unambiguously MM/DD/YYYY
      month = first - 1;
      day = second;
    } else if (first > 12 && second <= 12) {
      // Unambiguously DD/MM/YYYY
      day = first;
      month = second - 1;
    } else if (preferMDY) {
      month = first - 1;
      day = second;
    } else {
      day = first;
      month = second - 1;
    }

    if (month >= 0 && month <= 11 && day >= 1 && day <= 31 && year >= 1990 && year <= 2100) {
      return { date: new Date(year, month, day, hours, minutes, seconds), hasTime };
    }
  }

  return null;
}

export function cleanCounterparty(description: string, explicitCounterparty?: string): string {
  if (explicitCounterparty && explicitCounterparty.trim().length > 1) {
    const clean = explicitCounterparty.trim().replace(/\s+/g, ' ');
    if (!/^[-–—]+$/.test(clean) && clean.toLowerCase() !== 'n/a') {
      return titleCaseName(clean);
    }
  }

  const desc = description.trim().replace(/\s+/g, ' ');
  if (!desc) return 'Unknown';

  // Transfer patterns: "Transfer to JOHN DOE", "Send to JANE DOE", "Send - JANE DOE", "Received from ..."
  const transferMatch = desc.match(
    /(?:transfer\s+(?:to|from)|sent\s+to|send\s+to|send\s*-\s*|received\s+from|nip\s+(?:transfer\s+)?(?:to|from)|trf\s+(?:to|from)|inward\s+transfer\s+from|outward\s+transfer\s+to)\s+([A-Za-z0-9 .&'()-]{2,48})/i
  );
  if (transferMatch) {
    const candidate = transferMatch[1]
      .split(/\s+(?:via|ref|sess|nip|pos|on|at|\/|\|)/i)[0]
      .replace(/\d{6,}/g, '')
      .trim();
    if (candidate.length >= 2) {
      return titleCaseName(candidate);
    }
  }

  // Slash-separated Nigerian bank narrations: "NIP/GTB/ADEBAYO OLUWASEUN/Food"
  if (desc.includes('/')) {
    const parts = desc
      .split('/')
      .map((p) => p.trim())
      .filter((p) => p.length > 2 && !/^\d+$/.test(p) && !/^(nip|trf|pos|web|mob|ussd|ft|cr|dr|ng|lagos|abuja)$/i.test(p));
    if (parts.length > 0) {
      // Pick the part that looks most like a person or merchant name (letters + spaces)
      const nameLike = parts.find((p) => /^[A-Za-z][A-Za-z .&'-]{2,40}$/.test(p));
      if (nameLike) return titleCaseName(nameLike);
    }
  }

  // POS patterns
  if (/\bpos\b/i.test(desc)) {
    const posClean = desc
      .replace(/\b(pos|purchase|terminal|web|pymt|payment|txn|card|ngn)\b/gi, '')
      .replace(/\d{4,}/g, '')
      .replace(/[|/\\-]+/g, ' ')
      .trim();
    if (posClean.length >= 3) return titleCaseName(posClean.slice(0, 36));
  }

  // Fallback: clean first meaningful segment
  const fallback = desc
    .replace(/\b(ref|reference|txn|id|session)[:\s]*[a-z0-9-]+/gi, '')
    .replace(/\d{6,}/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return titleCaseName((fallback || desc).slice(0, 38));
}

function titleCaseName(input: string): string {
  const trimmed = input.trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'Unknown';
  // Keep well-known acronyms uppercase
  const acronyms = new Set(['POS', 'ATM', 'MTN', 'GLO', 'DSTV', 'GOTV', 'EKEDC', 'IKEDC', 'AEDC', 'PHCN', 'OPAY', 'KUDA', 'UBA', 'GTB', 'VAT', 'SMS', 'NIP', 'KFC']);
  return trimmed
    .split(' ')
    .map((word) => {
      const upper = word.toUpperCase();
      if (acronyms.has(upper)) return upper;
      if (word.length <= 1) return upper;
      return word[0].toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}
