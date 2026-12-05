import './pdfPolyfills';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type {
  BankId,
  ParsedStatement,
  ParseResult,
  Transaction,
  TransactionType,
} from '../../types/statement';
import { categorizeTransaction } from '../analytics/categorizer';
import {
  BANK_REGISTRY,
  cleanCounterparty,
  detectBankFromText,
  detectCurrency,
  detectPreferMDY,
  parseAmount,
  parseDate,
} from './normalizer';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PositionedItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

export interface VisualRow {
  page: number;
  y: number;
  cells: PositionedItem[];
  text: string;
}

const DATE_START_REGEX =
  /^(\d{4}\s+[A-Za-z]{3}\s+\d{1,2}(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?|\d{1,2}[-/\s][A-Za-z]{3}[-/\s]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)?|[A-Za-z]{3}\s+\d{1,2},?\s+\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)?|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)?|\d{4}[-/]\d{2}[-/]\d{2}(?:\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?)?)/i;

// Matches comma-formatted (1,234.56), comma-less (40000.00), signed (+40000.00 / -10000.00),
// accounting-parenthesized ((1,250.00)), currency-prefixed, and CR/DR-suffixed money tokens.
// Deliberately requires either decimals (.dd) or an explicit currency symbol so bare integers (account/IDs) never match.
const MONEY_TOKEN_REGEX =
  /^\(?[+-]?(?:₦|NGN|USD|GBP|EUR|GHS|KES|KSh|\$|£|€|₵)?\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{2})\)?(?:\s*(?:CR|DR))?$|^[+-]?(?:₦|NGN|USD|GBP|EUR|\$|£|€)\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/i;

export function groupIntoVisualRows(items: PositionedItem[], pageNum: number): VisualRow[] {
  if (items.length === 0) return [];
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(a.y - b.y) <= 3.2) return a.x - b.x;
    return b.y - a.y;
  });

  const rows: VisualRow[] = [];
  for (const item of sorted) {
    const last = rows[rows.length - 1];
    if (last && Math.abs(last.y - item.y) <= 3.5) {
      last.cells.push(item);
    } else {
      rows.push({ page: pageNum, y: item.y, cells: [item], text: '' });
    }
  }

  for (const row of rows) {
    row.cells.sort((a, b) => a.x - b.x);
    row.text = row.cells.map((c) => c.str).join(' ').replace(/\s+/g, ' ').trim();
  }

  return rows.filter((r) => r.text.length > 0);
}

interface KudaColumnLayout {
  headerRowIndex: number;
  dateMaxX: number;
  moneyInMaxX: number;
  moneyOutMaxX: number;
  categoryMaxX: number;
  toFromMaxX: number;
  descriptionMaxX: number;
}

function detectKudaColumnLayout(rows: VisualRow[]): KudaColumnLayout | null {
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    const row = rows[i];
    const lower = row.text.toLowerCase();
    if (
      lower.includes('date/time') &&
      lower.includes('money in') &&
      lower.includes('money out') &&
      lower.includes('balance')
    ) {
      let moneyInX = 77;
      let moneyOutX = 158;
      let categoryX = 240;
      let toFromX = 293;
      let descriptionX = 378;
      let balanceX = 520;

      for (const cell of row.cells) {
        const c = cell.str.trim().toLowerCase();
        if (c.includes('money in')) moneyInX = cell.x;
        else if (c.includes('money out')) moneyOutX = cell.x;
        else if (c.includes('category')) categoryX = cell.x;
        else if (/to\s*\/\s*from/.test(c)) toFromX = cell.x;
        else if (c.includes('description')) descriptionX = cell.x;
        else if (c.includes('balance')) balanceX = cell.x;
      }

      return {
        headerRowIndex: i,
        dateMaxX: moneyInX - 8,
        moneyInMaxX: moneyOutX - 8,
        moneyOutMaxX: categoryX - 8,
        categoryMaxX: toFromX - 8,
        toFromMaxX: descriptionX - 8,
        descriptionMaxX: balanceX - 24,
      };
    }
  }
  return null;
}

function isKudaFooterRow(row: VisualRow): boolean {
  if (row.y <= 90) return true;
  const lower = row.text.toLowerCase();
  return (
    lower.includes('kuda mf bank') ||
    lower.includes('ndic') ||
    lower.includes('1-11 commercial avenue') ||
    /^page\s+\d+\s+of\s+\d+$/i.test(lower.trim())
  );
}

function cleanKudaToFrom(rawToFrom: string): string {
  const joined = rawToFrom.replace(/\s+/g, ' ').trim();
  if (!joined) return '';

  // Kuda formats To/From as "Name/AccountNumber/BankName" (sometimes wrapped mid-number like "Name/8147 801152/Opay")
  const slashParts = joined
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);

  if (slashParts.length > 0) {
    // Take the first segment that isn't purely digits or a bank-prefix code like "Awe" when followed by a full name
    const first = slashParts[0];
    if (first.length <= 4 && slashParts.length >= 2 && /[A-Za-z]{3,}/.test(slashParts[1])) {
      // e.g. "Awe/Abdulwarith Abdulwahab/7650..." -> prefer full name
      const second = slashParts[1].replace(/\d{4,}/g, '').trim();
      if (second.length >= 3) return second;
    }
    const cleanedFirst = first.replace(/\d{5,}/g, '').trim();
    if (cleanedFirst.length >= 2) return cleanedFirst;
  }

  return joined.replace(/\d{6,}/g, '').trim();
}

export function extractKudaTransactionsFromVisualRows(
  rows: VisualRow[],
  layout: KudaColumnLayout
): { transactions: Transaction[]; skippedRows: number } {
  interface RawKudaTx {
    page: number;
    rowIndex: number;
    dateStr: string;
    timeStr: string;
    moneyInStr: string;
    moneyOutStr: string;
    categoryParts: string[];
    toFromParts: string[];
    descriptionParts: string[];
    balanceStr: string;
  }

  const rawList: RawKudaTx[] = [];
  let current: RawKudaTx | null = null;
  let skippedRows = 0;

  for (let i = layout.headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (isKudaFooterRow(row)) continue;

    // Skip repeated header rows if any appear on later pages
    const lower = row.text.toLowerCase();
    if (lower.includes('date/time') && lower.includes('money in') && lower.includes('money out')) {
      continue;
    }

    // Bucket cells into Kuda's 7 columns by X coordinate
    const dateCells: string[] = [];
    const moneyInCells: string[] = [];
    const moneyOutCells: string[] = [];
    const categoryCells: string[] = [];
    const toFromCells: string[] = [];
    const descCells: string[] = [];
    const balanceCells: string[] = [];

    for (const cell of row.cells) {
      const s = cell.str.trim();
      if (!s) continue;
      if (cell.x < layout.dateMaxX) dateCells.push(s);
      else if (cell.x < layout.moneyInMaxX) moneyInCells.push(s);
      else if (cell.x < layout.moneyOutMaxX) moneyOutCells.push(s);
      else if (cell.x < layout.categoryMaxX) categoryCells.push(s);
      else if (cell.x < layout.toFromMaxX) toFromCells.push(s);
      else if (cell.x < layout.descriptionMaxX) descCells.push(s);
      else balanceCells.push(s);
    }

    const dateColText = dateCells.join(' ').trim();
    const startsNewTx = /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(dateColText);

    if (startsNewTx) {
      if (current) rawList.push(current);
      current = {
        page: row.page,
        rowIndex: i,
        dateStr: dateColText,
        timeStr: '',
        moneyInStr: moneyInCells.join(' ').trim(),
        moneyOutStr: moneyOutCells.join(' ').trim(),
        categoryParts: categoryCells,
        toFromParts: toFromCells,
        descriptionParts: descCells,
        balanceStr: balanceCells.join(' ').trim(),
      };
    } else if (current) {
      // Continuation line of the current Kuda transaction
      if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(dateColText) && !current.timeStr) {
        current.timeStr = dateColText;
      }
      if (!current.moneyInStr && moneyInCells.length > 0) {
        current.moneyInStr = moneyInCells.join(' ').trim();
      }
      if (!current.moneyOutStr && moneyOutCells.length > 0) {
        current.moneyOutStr = moneyOutCells.join(' ').trim();
      }
      if (!current.balanceStr && balanceCells.length > 0) {
        current.balanceStr = balanceCells.join(' ').trim();
      }
      if (categoryCells.length > 0) current.categoryParts.push(...categoryCells);
      if (toFromCells.length > 0) current.toFromParts.push(...toFromCells);
      if (descCells.length > 0) current.descriptionParts.push(...descCells);
    }
  }

  if (current) rawList.push(current);

  const transactions: Transaction[] = [];

  for (const item of rawList) {
    const dateCombined = item.timeStr ? `${item.dateStr} ${item.timeStr}` : item.dateStr;
    const parsedDate = parseDate(dateCombined);
    if (!parsedDate) {
      skippedRows++;
      continue;
    }

    const moneyInVal = parseAmount(item.moneyInStr);
    const moneyOutVal = parseAmount(item.moneyOutStr);

    let amount = 0;
    let type: TransactionType | null = null;

    if (moneyInVal !== null && Math.abs(moneyInVal) > 0) {
      amount = Math.abs(moneyInVal);
      type = 'credit';
    } else if (moneyOutVal !== null && Math.abs(moneyOutVal) > 0) {
      amount = Math.abs(moneyOutVal);
      type = 'debit';
    }

    if (!type || amount <= 0) {
      skippedRows++;
      continue;
    }

    const rawCategory = item.categoryParts.join(' ').replace(/\s+/g, ' ').trim();
    const rawToFrom = item.toFromParts.join(' ').replace(/\s+/g, ' ').trim();
    const rawDesc = item.descriptionParts.join(' ').replace(/\s+/g, ' ').trim();
    const balance = parseAmount(item.balanceStr) ?? undefined;

    const explicitCounterparty = cleanKudaToFrom(rawToFrom);
    const description = rawDesc || explicitCounterparty || rawCategory || 'Kuda Transaction';
    const counterparty = cleanCounterparty(description, explicitCounterparty || undefined);
    const category = categorizeTransaction(
      `${description} ${rawToFrom}`,
      type,
      rawCategory || undefined
    );

    transactions.push({
      id: `kuda-tx-${item.page}-${item.rowIndex}`,
      date: parsedDate.date,
      hasTime: parsedDate.hasTime,
      description,
      counterparty,
      amount,
      type,
      balance,
      category,
      rawCategory: rawCategory || undefined,
    });
  }

  return { transactions, skippedRows };
}

interface ColumnPositions {
  debitX?: number;
  creditX?: number;
  amountX?: number;
  balanceX?: number;
}

function detectColumnPositions(rows: VisualRow[]): ColumnPositions {
  const pos: ColumnPositions = {};
  for (const row of rows.slice(0, 60)) {
    const lower = row.text.toLowerCase();
    // Require a real table header (must have date/description/balance alongside money columns so summary boxes aren't matched)
    const hasTableAnchor =
      lower.includes('date') || lower.includes('description') || lower.includes('narration') || lower.includes('balance');
    if (
      hasTableAnchor &&
      (lower.includes('debit') || lower.includes('money out') || lower.includes('withdrawal')) &&
      (lower.includes('credit') || lower.includes('money in') || lower.includes('deposit') || lower.includes('balance'))
    ) {
      for (const cell of row.cells) {
        const c = cell.str.trim().toLowerCase();
        if (/^(money\s*out|debit|withdrawal|dr)$/.test(c) || (c.includes('money out') && !c.includes('money in'))) {
          pos.debitX = cell.x;
        } else if (/^(money\s*in|credit|deposit|cr)$/.test(c) || (c.includes('money in') && !c.includes('money out'))) {
          pos.creditX = cell.x;
        } else if (/debit\s*\/\s*credit|amount/.test(c)) {
          pos.amountX = cell.x;
        } else if (/balance/.test(c)) {
          pos.balanceX = cell.x;
        }
      }
      if (pos.debitX !== undefined || pos.creditX !== undefined || pos.amountX !== undefined) {
        break;
      }
    }
  }
  return pos;
}

function isMoneyCell(text: string): boolean {
  const t = text.trim();
  if (!t || t === '--' || t === '-') return false;
  return MONEY_TOKEN_REGEX.test(t);
}

interface ColumnRange {
  minX: number;
  maxX: number;
}

interface StandardDebitCreditLayout {
  headerYByPage: Map<number, number>;
  narrationMinX: number;
  narrationMaxX: number;
  debitRange: ColumnRange;
  creditRange: ColumnRange;
  balanceRange?: ColumnRange;
  hasBottomFooter: boolean;
  isOpayTable: boolean;
}

function detectStandardDebitCreditLayout(rows: VisualRow[], bankId: BankId): StandardDebitCreditLayout | null {
  const headerYByPage = new Map<number, number>();
  let dateX = 39;
  let valueDateX: number | undefined;
  let descX: number | undefined;
  let debitX: number | undefined;
  let creditX: number | undefined;
  let balanceX: number | undefined;
  let trailingX: number | undefined;
  let hasChannelHeader = false;

  for (const row of rows) {
    const lower = row.text.toLowerCase();
    const hasDateCol =
      lower.includes('trans date') ||
      lower.includes('trans. date') ||
      lower.includes('trans. time') ||
      lower.includes('transaction date') ||
      /\bdate\b/.test(lower);
    const hasDescCol =
      lower.includes('narration') ||
      lower.includes('description') ||
      lower.includes('remarks') ||
      lower.includes('transaction detail') ||
      lower.includes('details') ||
      lower.includes('particulars') ||
      lower.includes('memo');
    const hasDebitCol =
      lower.includes('debit') ||
      lower.includes('money out') ||
      lower.includes('paid out') ||
      lower.includes('withdrawal') ||
      lower.includes('outflow');
    const hasCreditCol =
      lower.includes('credit') ||
      lower.includes('money in') ||
      lower.includes('paid in') ||
      lower.includes('deposit') ||
      lower.includes('inflow');

    if (hasDateCol && hasDescCol && hasDebitCol && hasCreditCol) {
      // Only record table header Y on pages where it sits at the top of the table
      // (never skip rows above a mid-page secondary section like OPay's Savings Account)
      if (row.page === 1 || row.y >= 650) {
        headerYByPage.set(row.page, row.y);
      }
      if (debitX === undefined || creditX === undefined) {
        for (const cell of row.cells) {
          const c = cell.str.trim().toLowerCase();
          if (
            c.includes('trans date') ||
            c.includes('trans. date') ||
            c.includes('trans. time') ||
            c.includes('transaction date') ||
            c === 'date'
          ) {
            dateX = cell.x;
          } else if (c.includes('value date')) {
            valueDateX = cell.x;
          } else if (
            c === 'description' ||
            c === 'narration' ||
            c === 'remarks' ||
            c.includes('transaction detail') ||
            c === 'details' ||
            c === 'particulars' ||
            c === 'memo'
          ) {
            descX = cell.x;
          } else if (
            c === 'debit' ||
            c === 'debits' ||
            c.startsWith('debit') ||
            c.includes('money out') ||
            c.includes('paid out') ||
            c.includes('withdrawal') ||
            c.includes('outflow')
          ) {
            debitX = cell.x;
          } else if (
            c === 'credit' ||
            c === 'credits' ||
            c.startsWith('credit') ||
            c.includes('money in') ||
            c.includes('paid in') ||
            c.includes('deposit') ||
            c.includes('inflow')
          ) {
            creditX = cell.x;
          } else if (c.includes('balance')) {
            balanceX = cell.x;
          } else if (
            c === 'channel' ||
            c.includes('transaction id') ||
            c.includes('reference') ||
            c === 'ref' ||
            c === 'ref.'
          ) {
            if (c === 'channel') hasChannelHeader = true;
            if (trailingX === undefined || cell.x > trailingX) {
              trailingX = cell.x;
            }
          }
        }
      }
    }
  }

  if (headerYByPage.size === 0 || debitX === undefined || creditX === undefined) {
    return null;
  }

  // Sort all columns right of narration left-to-right so ANY order works (Debit-then-Credit OR Credit-then-Debit, with or without Balance)
  type ColKind = 'debit' | 'credit' | 'balance' | 'trailing';
  const cols: { kind: ColKind; x: number }[] = [
    { kind: 'debit', x: debitX },
    { kind: 'credit', x: creditX },
  ];
  if (balanceX !== undefined) cols.push({ kind: 'balance', x: balanceX });
  if (trailingX !== undefined && trailingX > Math.max(debitX, creditX)) {
    cols.push({ kind: 'trailing', x: trailingX });
  }
  cols.sort((a, b) => a.x - b.x);

  const rangeMap = new Map<ColKind, ColumnRange>();
  for (let i = 0; i < cols.length; i++) {
    const prev = cols[i - 1];
    const curr = cols[i];
    const next = cols[i + 1];
    const minX = prev ? (prev.x + curr.x) / 2 : curr.x - 18;
    const maxX = next ? (curr.x + next.x) / 2 : Infinity;
    rangeMap.set(curr.kind, { minX, maxX });
  }

  const firstAmountMinX = rangeMap.get(cols[0].kind)!.minX;
  const isOpayTable = bankId === 'opay' || hasChannelHeader;

  // Compute narration start X:
  // - If Description/Transaction Detail header sits cleanly to the right of Date, start slightly left of it
  // - Except UBA which centers "NARRATION" way past its text start (valueDateX + 55)
  let narrationMinX: number;
  if (valueDateX !== undefined) {
    narrationMinX = valueDateX + 55;
  } else if (descX !== undefined && descX > dateX + 45) {
    narrationMinX = descX - 10;
  } else {
    narrationMinX = dateX + 70;
  }

  // Only treat Y <= 95 as a bottom footer zone when we actually observe footer/disclaimer text there
  const hasObservedFooter = rows.some(
    (r) =>
      r.page <= 3 &&
      r.y <= 95 &&
      /ubagroup|chat with leo|africa's global bank|head office|ndic|licensed by|cbn|page\s+\d+\s+of\s+\d+|rc\s*[:#]?\s*\d/i.test(
        r.text
      )
  );

  return {
    headerYByPage,
    narrationMinX,
    narrationMaxX: firstAmountMinX,
    debitRange: rangeMap.get('debit')!,
    creditRange: rangeMap.get('credit')!,
    balanceRange: rangeMap.get('balance'),
    hasBottomFooter: hasObservedFooter,
    isOpayTable,
  };
}

function isStandardBankFooterRow(row: VisualRow, hasBottomFooter: boolean): boolean {
  const lower = row.text.toLowerCase();
  if (
    lower.includes('ubagroup') ||
    lower.includes('chat with leo') ||
    lower.includes("africa's global bank") ||
    lower.includes('head office:') ||
    lower.includes('privacy policy') ||
    lower.includes('the contents of this statement may indicate') ||
    lower.includes('prohibit the use of this statement') ||
    lower.includes('please reach us via the following contact') ||
    lower.includes('this statement and the actual transaction result') ||
    lower.includes('due to different statistical logic') ||
    lower.includes('the actual transaction amount.') ||
    lower.includes('records; the details are for personal reconciliation') ||
    /^https?:\/\/www\.palmpay\.com/i.test(lower.trim()) ||
    /^page\s+\d+\s+of\s+\d+$/i.test(lower.trim()) ||
    /^\d{1,3}$/.test(lower.trim())
  ) {
    return true;
  }
  return hasBottomFooter && row.y <= 95;
}

/**
 * Universal column-aware nearest-anchor parser for vertically-centered and multi-line
 * bank PDF tables (UBA, OPay, PalmPay, GTBank, Access, Zenith, FirstBank, Moniepoint, etc.).
 */
function extractStandardDebitCreditTransactions(
  rows: VisualRow[],
  layout: StandardDebitCreditLayout,
  preferMDY: boolean
): { transactions: Transaction[]; skippedRows: number } {
  const byPage = new Map<number, VisualRow[]>();
  for (const row of rows) {
    const list = byPage.get(row.page) ?? [];
    list.push(row);
    byPage.set(row.page, list);
  }

  const transactions: Transaction[] = [];
  let skippedRows = 0;
  let reachedSecondarySection = false;

  for (const [pageNum, pageRows] of byPage.entries()) {
    if (reachedSecondarySection) break;
    const headerY = layout.headerYByPage.get(pageNum);
    const bodyRows: VisualRow[] = [];

    for (const r of pageRows) {
      // OPay PDFs append a separate "Savings Account" (OWealth) section that mirrors internal sweeps; stop once it begins
      if (layout.isOpayTable && /\bsavings account\b/i.test(r.text)) {
        reachedSecondarySection = true;
        break;
      }
      if (isStandardBankFooterRow(r, layout.hasBottomFooter)) continue;
      if (headerY !== undefined && r.y >= headerY - 2) continue;
      bodyRows.push(r);
    }

    interface AnchorTx {
      rowIndex: number;
      y: number;
      date: Date;
      hasTime: boolean;
      amount: number;
      type: TransactionType;
      balance?: number;
      narrationLines: { y: number; text: string }[];
    }

    const anchors: AnchorTx[] = [];
    const floatingNarrations: { y: number; text: string }[] = [];

    for (let i = 0; i < bodyRows.length; i++) {
      const row = bodyRows[i];
      const dateMatch = row.text.match(DATE_START_REGEX);

      // Extract narration fragment on this row
      const narrText = row.cells
        .filter((c) => c.x >= layout.narrationMinX && c.x < layout.narrationMaxX)
        .map((c) => c.str.trim())
        .join(' ')
        .trim();

      if (dateMatch) {
        const parsedDate = parseDate(dateMatch[1], preferMDY);
        const debitCells = row.cells.filter(
          (c) => c.x >= layout.debitRange.minX && c.x < layout.debitRange.maxX && isMoneyCell(c.str)
        );
        const creditCells = row.cells.filter(
          (c) => c.x >= layout.creditRange.minX && c.x < layout.creditRange.maxX && isMoneyCell(c.str)
        );
        const balCells = layout.balanceRange
          ? row.cells.filter(
              (c) =>
                c.x >= layout.balanceRange!.minX &&
                c.x < layout.balanceRange!.maxX &&
                isMoneyCell(c.str)
            )
          : [];

        const debitVal = debitCells[0] ? parseAmount(debitCells[0].str) : null;
        const creditVal = creditCells[0] ? parseAmount(creditCells[0].str) : null;
        const balance = balCells[0] ? parseAmount(balCells[0].str) ?? undefined : undefined;

        let amount = 0;
        let type: TransactionType | null = null;
        if (debitVal !== null && Math.abs(debitVal) > 0) {
          amount = Math.abs(debitVal);
          type = 'debit';
        } else if (creditVal !== null && Math.abs(creditVal) > 0) {
          amount = Math.abs(creditVal);
          type = 'credit';
        }

        if (parsedDate && type && amount > 0) {
          anchors.push({
            rowIndex: i,
            y: row.y,
            date: parsedDate.date,
            hasTime: parsedDate.hasTime,
            amount,
            type,
            balance,
            narrationLines: narrText ? [{ y: row.y, text: narrText }] : [],
          });
          continue;
        }
        // Skip zero-amount rows (e.g. 0.00 airtime promo/coupon rows) without letting them become floating narrations
        if (parsedDate && (debitVal === 0 || creditVal === 0)) {
          skippedRows++;
          continue;
        }
      }

      if (narrText) {
        floatingNarrations.push({ y: row.y, text: narrText });
      }
    }

    // Attach each floating narration line to its vertically nearest transaction anchor on the same page
    for (const line of floatingNarrations) {
      if (anchors.length === 0) continue;
      let nearest = anchors[0];
      let bestDist = Math.abs(line.y - nearest.y);
      for (let a = 1; a < anchors.length; a++) {
        const dist = Math.abs(line.y - anchors[a].y);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = anchors[a];
        }
      }
      if (bestDist <= 38) {
        nearest.narrationLines.push(line);
      }
    }

    for (const anchor of anchors) {
      // Sort narration lines top-to-bottom (descending Y in PDF coordinates)
      anchor.narrationLines.sort((a, b) => b.y - a.y);
      const description =
        anchor.narrationLines
          .map((l) => l.text)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim() || 'Bank Transaction';

      if (/^(opening|closing)\s+balance/i.test(description)) {
        skippedRows++;
        continue;
      }

      const counterparty = cleanCounterparty(description);
      const category = categorizeTransaction(description, anchor.type);

      transactions.push({
        id: `std-pdf-tx-${pageNum}-${anchor.rowIndex}`,
        date: anchor.date,
        hasTime: anchor.hasTime,
        description,
        counterparty,
        amount: anchor.amount,
        type: anchor.type,
        balance: anchor.balance,
        category,
      });
    }
  }

  return { transactions, skippedRows };
}

export function extractTransactionsFromVisualRows(
  rows: VisualRow[],
  bankId: BankId
): { transactions: Transaction[]; skippedRows: number } {
  // Auto-detect statement-wide date order (MM/DD/YYYY vs DD/MM/YYYY) from all dated rows
  const dateSamples: string[] = [];
  for (const r of rows) {
    const m = r.text.match(DATE_START_REGEX);
    if (m) dateSamples.push(m[1]);
  }
  const preferMDY = detectPreferMDY(dateSamples);

  // 1. Dedicated column-aware Kuda PDF parser
  const kudaLayout = detectKudaColumnLayout(rows);
  if (kudaLayout) {
    return extractKudaTransactionsFromVisualRows(rows, kudaLayout);
  }

  // 2. Universal column-aware nearest-anchor parser (OPay, UBA, PalmPay, GTBank, Access, Zenith, FirstBank, Moniepoint, etc.)
  const stdLayout = detectStandardDebitCreditLayout(rows, bankId);
  if (stdLayout) {
    return extractStandardDebitCreditTransactions(rows, stdLayout, preferMDY);
  }

  const colPos = detectColumnPositions(rows);
  const transactions: Transaction[] = [];
  let skippedRows = 0;

  let prevBalance: number | undefined;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const dateMatch = row.text.match(DATE_START_REGEX);
    if (!dateMatch) continue;

    const parsedDate = parseDate(dateMatch[1], preferMDY);
    if (!parsedDate) continue;

    const extraDescParts: string[] = [];
    let lookahead = i + 1;
    while (lookahead < rows.length && lookahead <= i + 2) {
      const next = rows[lookahead];
      if (next.page !== row.page) break;
      if (DATE_START_REGEX.test(next.text)) break;
      if (next.cells.some((c) => isMoneyCell(c.str))) break;
      if (/^(page \d+|generated|statement|summary|opening balance|closing balance|kuda|opay)/i.test(next.text)) break;
      if (next.text.length > 2 && next.text.length < 90) {
        extraDescParts.push(next.text);
        lookahead++;
      } else {
        break;
      }
    }

    const moneyCells = row.cells.filter((c) => isMoneyCell(c.str));
    if (moneyCells.length === 0) {
      skippedRows++;
      continue;
    }

    const nonMoneyText = row.cells
      .filter((c) => !isMoneyCell(c.str))
      .map((c) => c.str.trim())
      .join(' ')
      .replace(DATE_START_REGEX, '')
      .replace(/\s+/g, ' ')
      .trim();

    const description = [nonMoneyText, ...extraDescParts].filter(Boolean).join(' ').trim() || 'Bank Transaction';

    if (/^(opening|closing)\s+balance/i.test(description)) {
      const balVal = parseAmount(moneyCells[moneyCells.length - 1].str);
      if (balVal !== null) prevBalance = balVal;
      skippedRows++;
      continue;
    }

    let amount = 0;
    let type: TransactionType | null = null;
    let balance: number | undefined;

    let txMoneyCells = moneyCells;
    if (moneyCells.length >= 2) {
      const lastCell = moneyCells[moneyCells.length - 1];
      const lastVal = parseAmount(lastCell.str);
      if (lastVal !== null) {
        balance = lastVal;
        txMoneyCells = moneyCells.slice(0, -1);
      }
    }

    const primaryCell = txMoneyCells[0];
    const primaryStr = primaryCell.str.trim();
    const primaryVal = parseAmount(primaryStr);

    if (primaryVal !== null && Math.abs(primaryVal) > 0) {
      amount = Math.abs(primaryVal);

      if (primaryStr.startsWith('-') || /\bdr\b/i.test(primaryStr)) {
        type = 'debit';
      } else if (primaryStr.startsWith('+') || /\bcr\b/i.test(primaryStr)) {
        type = 'credit';
      } else if (colPos.debitX !== undefined && colPos.creditX !== undefined) {
        const distDebit = Math.abs(primaryCell.x - colPos.debitX);
        const distCredit = Math.abs(primaryCell.x - colPos.creditX);
        type = distCredit < distDebit ? 'credit' : 'debit';
      } else if (prevBalance !== undefined && balance !== undefined) {
        const diff = balance - prevBalance;
        if (Math.abs(Math.abs(diff) - amount) <= Math.max(1, amount * 0.01)) {
          type = diff >= 0 ? 'credit' : 'debit';
        }
      }

      if (!type) {
        if (/\b(inward|received|credit|deposit|transfer from|cashback|interest|refund|salary)\b/i.test(description)) {
          type = 'credit';
        } else {
          type = 'debit';
        }
      }
    }

    if (balance !== undefined) {
      prevBalance = balance;
    }

    if (!type || amount <= 0) {
      skippedRows++;
      continue;
    }

    const cleanDesc =
      bankId === 'kuda'
        ? description.replace(/\b(outward transfer|inward transfer)\b/i, (m) => m).trim()
        : description;

    const counterparty = cleanCounterparty(cleanDesc);
    const category = categorizeTransaction(cleanDesc, type);

    transactions.push({
      id: `pdf-tx-${row.page}-${i}`,
      date: parsedDate.date,
      hasTime: parsedDate.hasTime,
      description: cleanDesc,
      counterparty,
      amount,
      type,
      balance,
      category,
    });
  }

  return { transactions, skippedRows };
}

function extractPdfAccountName(rows: VisualRow[], fullText: string, bankId: BankId): string | undefined {
  const labeled = fullText.match(/(?:account\s*name|customer\s*name|account\s*holder)\s*[:\-]?\s*([A-Z][A-Za-z .,'-]{3,45})/i);
  if (labeled?.[1]) return labeled[1].trim();

  // PalmPay & similar headers: "Name ABDULWARITH AYOMIDE\nABDULWAHAB\nPhone Number ..."
  const page1Header = rows
    .filter((r) => r.page === 1)
    .slice(0, 14)
    .map((r) => r.text)
    .join('\n');
  const genericName = page1Header.match(
    /(?:^|\n)Name\s+([A-Z][A-Za-z .,'-]{2,45}(?:\n[A-Z][A-Za-z .,'-]{2,30})?)(?=\n(?:Phone|Account|Statement|Print|Address|Total)|$)/
  );
  if (genericName?.[1]) {
    return genericName[1]
      .replace(/\s+/g, ' ')
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  // UBA greeting line: "Hello ABDULWARITH AYOMIDE ABDULWAHAB,"
  const helloMatch = fullText.match(/\bHello\s+([A-Z][A-Za-z .'-]{3,45}),/);
  if (helloMatch?.[1]) {
    return helloMatch[1]
      .trim()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  // Kuda puts the account holder name at top-left of Page 1 (x < 60, y > 770)
  if (bankId === 'kuda') {
    const topRows = rows.filter((r) => r.page === 1 && r.y >= 770);
    for (const r of topRows) {
      const leftCell = r.cells.find((c) => c.x < 60 && /[A-Za-z]{3,}/.test(c.str));
      if (leftCell && !/account|date|summary|balance/i.test(leftCell.str)) {
        return leftCell.str
          .replace(/,/g, '')
          .trim()
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(' ');
      }
    }
  }
  return undefined;
}

function extractIssuerMetadataText(rows: VisualRow[]): string {
  const parts: string[] = [];
  const page1Rows = rows.filter((r) => r.page === 1);

  // 1. Everything on Page 1 up to and including the transaction table header (or before the first dated transaction)
  for (const row of page1Rows) {
    const lower = row.text.toLowerCase();
    const isTableHeader =
      (lower.includes('date') || lower.includes('trans. time')) &&
      (lower.includes('balance') || lower.includes('debit') || lower.includes('money out'));
    if (isTableHeader) {
      parts.push(row.text);
      break;
    }
    if (DATE_START_REGEX.test(row.text) && row.cells.some((c) => isMoneyCell(c.str))) {
      break;
    }
    parts.push(row.text);
  }

  // 2. Page footers (Y <= 95) from the first 3 pages — where banks like Kuda & UBA print official issuer details
  for (const row of rows) {
    if (row.page > 3) break;
    if (row.y <= 95) {
      parts.push(row.text);
    }
  }

  // 3. Last page trailing disclaimer/footer (after the last dated row) — where banks like PalmPay print issuer domain & contact info
  const lastPage = rows.length > 0 ? rows[rows.length - 1].page : 1;
  if (lastPage > 1) {
    const lastPageRows = rows.filter((r) => r.page === lastPage);
    let lastDatedIdx = -1;
    for (let i = 0; i < lastPageRows.length; i++) {
      if (DATE_START_REGEX.test(lastPageRows[i].text)) lastDatedIdx = i;
    }
    for (let i = lastDatedIdx + 1; i < lastPageRows.length; i++) {
      parts.push(lastPageRows[i].text);
    }
  }

  return parts.join('\n');
}

/**
 * Fallback tabular extractor for unknown PDF layouts: clusters X positions of multi-cell rows
 * into columns so the user can map Date / Description / Debit / Credit in the Column Mapper modal.
 */
function extractTabularGridForMapping(
  rows: VisualRow[]
): { headers: string[]; rows: string[][] } | null {
  const multiCellRows = rows.filter((r) => r.cells.length >= 3);
  if (multiCellRows.length < 4) return null;

  // Find a likely header row (contains at least 2 table keywords like date/amount/debit/credit/desc/balance)
  const headerKeywords = /\b(date|time|desc|narration|detail|remark|particular|debit|credit|amount|money|withdraw|deposit|balance|inflow|outflow|type)\b/gi;
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(multiCellRows.length, 25); i++) {
    const matches = multiCellRows[i].text.match(headerKeywords);
    if (matches && new Set(matches.map((m) => m.toLowerCase())).size >= 2) {
      headerRowIdx = i;
      break;
    }
  }

  const candidateRows = headerRowIdx !== -1 ? multiCellRows.slice(headerRowIdx) : multiCellRows;
  if (candidateRows.length < 4) return null;

  // Cluster cell X positions across the first 40 candidate rows into column anchors (bucket width ~38pt)
  const anchors: number[] = [];
  for (const row of candidateRows.slice(0, 40)) {
    for (const cell of row.cells) {
      const existingIdx = anchors.findIndex((ax) => Math.abs(ax - cell.x) <= 36);
      if (existingIdx === -1) {
        anchors.push(cell.x);
      } else {
        anchors[existingIdx] = (anchors[existingIdx] * 3 + cell.x) / 4;
      }
    }
  }
  anchors.sort((a, b) => a - b);
  if (anchors.length < 3 || anchors.length > 10) return null;

  const projectRow = (row: VisualRow): string[] => {
    const cols = new Array<string>(anchors.length).fill('');
    for (const cell of row.cells) {
      let best = 0;
      let bestDist = Math.abs(cell.x - anchors[0]);
      for (let k = 1; k < anchors.length; k++) {
        const d = Math.abs(cell.x - anchors[k]);
        if (d < bestDist) {
          bestDist = d;
          best = k;
        }
      }
      cols[best] = cols[best] ? `${cols[best]} ${cell.str.trim()}` : cell.str.trim();
    }
    return cols;
  };

  const projected = candidateRows.map(projectRow);
  const headers =
    headerRowIdx !== -1
      ? projected[0].map((h, i) => h || `Column ${i + 1}`)
      : anchors.map((_, i) => `Column ${i + 1}`);
  const dataRows = (headerRowIdx !== -1 ? projected.slice(1) : projected).filter(
    (r) => r.filter(Boolean).length >= 2
  );

  if (dataRows.length < 3) return null;
  return { headers, rows: dataRows };
}

/**
 * Builds a strictly anonymized layout summary (zero names, zero amounts, zero transactions)
 * so users can report an unsupported bank PDF layout without exposing private financial data.
 */
function buildAnonymizedPdfDiagnostics(rows: VisualRow[], bankId: BankId, numPages: number): string {
  const headerKeywords = /\b(date|time|trans|value|desc|narration|detail|remark|particular|debit|credit|amount|money|in|out|withdraw|deposit|balance|channel|ref|id|category|type)\b/i;
  const candidateHeaders = rows
    .filter((r) => r.page === 1 && r.cells.length >= 3)
    .slice(0, 20)
    .find((r) => r.cells.filter((c) => headerKeywords.test(c.str)).length >= 2);

  const safeHeaders = candidateHeaders
    ? candidateHeaders.cells
        .map((c) => `${c.str.replace(/\d+/g, '#').trim().slice(0, 22)}@x${Math.round(c.x)}`)
        .join(' | ')
    : 'none-detected';

  return `MoneyWrapped Layout Report | type=pdf | pages=${numPages} | detectedBank=${bankId} | totalRows=${rows.length} | header=[${safeHeaders}]`;
}

async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') {
    return new Uint8Array(await file.arrayBuffer());
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read file'));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Reads page text items using `streamTextContent().getReader()` so older iOS Safari/WebKit (< 18)
 * never hits `for await (const x of readableStream)` inside `page.getTextContent()`.
 */
async function readPageTextItems(
  page: Awaited<ReturnType<pdfjsLib.PDFDocumentProxy['getPage']>>
): Promise<PositionedItem[]> {
  const items: PositionedItem[] = [];

  const pushRawItems = (rawItems: readonly unknown[]) => {
    for (let idx = 0; idx < rawItems.length; idx++) {
      const rawItem = rawItems[idx] as { str?: string; transform?: number[]; width?: number };
      if (!rawItem || typeof rawItem.str !== 'string' || !rawItem.str.trim() || !rawItem.transform) {
        continue;
      }
      items.push({
        str: rawItem.str,
        x: rawItem.transform[4],
        y: rawItem.transform[5],
        width: rawItem.width ?? 0,
      });
    }
  };

  if (typeof page.streamTextContent === 'function') {
    const stream = page.streamTextContent();
    if (stream && typeof stream.getReader === 'function') {
      const reader = stream.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && Array.isArray(value.items)) {
            pushRawItems(value.items);
          }
        }
      } finally {
        reader.releaseLock();
      }
      return items;
    }
  }

  const textContent = await page.getTextContent();
  pushRawItems(textContent.items);
  return items;
}

export async function parsePdfFile(file: File, password?: string): Promise<ParseResult> {
  try {
    const data = await readFileAsUint8Array(file);
    const loadingTask = pdfjsLib.getDocument({
      data,
      password,
    });

    const pdf = await loadingTask.promise;
    const allRows: VisualRow[] = [];
    let fullText = '';

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const items = await readPageTextItems(page);

      const pageRows = groupIntoVisualRows(items, pageNum);
      allRows.push(...pageRows);
      if (pageNum <= 3) {
        fullText += pageRows.map((r) => r.text).join('\n') + '\n';
      }
    }

    if (allRows.length === 0) {
      return {
        status: 'error',
        message: 'This PDF appears to be a scanned image without selectable text.',
        details: 'Export a digital PDF, CSV, or Excel statement directly from your bank app (OPay, Kuda, UBA, PalmPay, etc.).',
        diagnostics: `type=pdf | pages=${pdf.numPages} | textRows=0 (image-only PDF)`,
      };
    }

    const issuerText = extractIssuerMetadataText(allRows);
    const bankId = detectBankFromText(issuerText, file.name);
    const { code: currency, symbol: currencySymbol } = detectCurrency(fullText);
    const { transactions, skippedRows } = extractTransactionsFromVisualRows(allRows, bankId);

    if (transactions.length === 0) {
      // Fallback: if the PDF contains a structured multi-column table we didn't auto-recognize,
      // route it into the interactive Column Mapper modal instead of dead-ending.
      const tabularFallback = extractTabularGridForMapping(allRows);
      if (tabularFallback) {
        return {
          status: 'needs_mapping',
          fileName: file.name,
          headers: tabularFallback.headers,
          previewRows: tabularFallback.rows.slice(0, 6),
          allRows: tabularFallback.rows,
          detectedBank: bankId,
          currency,
          currencySymbol,
        };
      }

      return {
        status: 'error',
        message: 'We read the PDF text, but could not detect a standard transaction table.',
        details: 'Try exporting your statement as CSV or Excel (.xlsx) from your bank app for exact column parsing.',
        diagnostics: buildAnonymizedPdfDiagnostics(allRows, bankId, pdf.numPages),
      };
    }

    transactions.sort((a, b) => a.date.getTime() - b.date.getTime());

    const accountName = extractPdfAccountName(allRows, fullText, bankId);

    const statement: ParsedStatement = {
      bank: BANK_REGISTRY[bankId],
      accountName,
      currency,
      currencySymbol,
      transactions,
      fileName: file.name,
      fileType: 'pdf',
      periodStart: transactions[0].date,
      periodEnd: transactions[transactions.length - 1].date,
      skippedRows,
    };

    return { status: 'success', statement };
  } catch (err: unknown) {
    const errorObj = err as { name?: string; code?: number; message?: string };
    if (errorObj?.name === 'PasswordException') {
      return {
        status: 'needs_password',
        fileName: file.name,
        incorrectPassword: errorObj.code === 2,
      };
    }
    return {
      status: 'error',
      message: 'Could not open this PDF file.',
      details: errorObj?.message ?? String(err),
    };
  }
}
