import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  BankId,
  ColumnMapping,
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

const HEADER_KEYWORDS = [
  'date',
  'time',
  'trans',
  'description',
  'narration',
  'remarks',
  'details',
  'debit',
  'credit',
  'amount',
  'money in',
  'money out',
  'withdrawal',
  'deposit',
  'balance',
  'to / from',
  'category',
  'reference',
];

function scoreHeaderRow(row: string[]): number {
  const nonEmpty = row.map((c) => c.trim().toLowerCase()).filter(Boolean);
  if (nonEmpty.length < 3) return 0;

  let score = 0;
  for (const cell of nonEmpty) {
    if (cell.length > 45) continue;
    for (const kw of HEADER_KEYWORDS) {
      if (cell === kw || cell.includes(kw)) {
        score += 2;
        break;
      }
    }
  }
  return score;
}

function findHeaderRowIndex(rows: string[][]): number {
  let bestIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(rows.length, 35);
  for (let i = 0; i < maxScan; i++) {
    const score = scoreHeaderRow(rows[i]);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestScore >= 4 ? bestIdx : 0;
}

export function inferColumnMapping(headers: string[]): ColumnMapping | null {
  const norm = headers.map((h) => h.trim().toLowerCase().replace(/\s+/g, ' '));

  const findIndex = (patterns: RegExp[], exclude?: RegExp): number => {
    for (const pat of patterns) {
      const idx = norm.findIndex((h) => pat.test(h) && (!exclude || !exclude.test(h)));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const dateIndex = findIndex([
    /^trans\.?\s*time$/,
    /^date\s*\/\s*time$/,
    /^transaction\s*date/,
    /^trans\.?\s*date/,
    /^posting\s*date/,
    /^date$/,
    /date/,
    /time/,
  ]);

  const descriptionIndex = findIndex([
    /^description$/,
    /^narration$/,
    /^transaction\s*details?$/,
    /^remarks?$/,
    /^particulars?$/,
    /^details?$/,
    /^memo$/,
    /description|narration|remark|particular/,
  ]);

  const counterpartyIndex = findIndex([
    /^to\s*\/\s*from$/,
    /^beneficiary$/,
    /^counterparty$/,
    /^merchant$/,
    /^recipient$/,
    /^sender\s*\/\s*receiver$/,
  ]);

  const categoryIndex = findIndex([/^category$/, /^trans\.?\s*type$/, /category/]);

  const debitIndex = findIndex(
    [
      /^money\s*out$/,
      /^debit(\s*\(.*\))?$/,
      /^withdrawal(s)?$/,
      /^dr(\s*amount)?$/,
      /^outflow$/,
      /^paid\s*out$/,
      /debit|money out|withdrawal/,
    ],
    /debit\s*\/\s*credit|credit\s*\/\s*debit/
  );

  const creditIndex = findIndex(
    [
      /^money\s*in$/,
      /^credit(\s*\(.*\))?$/,
      /^deposit(s)?$/,
      /^cr(\s*amount)?$/,
      /^inflow$/,
      /^paid\s*in$/,
      /credit|money in|deposit/,
    ],
    /debit\s*\/\s*credit|credit\s*\/\s*debit/
  );

  const amountIndex = findIndex([
    /^debit\s*\/\s*credit/,
    /^credit\s*\/\s*debit/,
    /^amount/,
    /^transaction\s*amount/,
    /^value$/,
  ]);

  const typeIndex = findIndex([
    /^type$/,
    /^dr\s*\/\s*cr$/,
    /^cr\s*\/\s*dr$/,
    /^direction$/,
    /^entry\s*type$/,
  ]);

  const balanceIndex = findIndex([/^balance/, /balance/]);

  const hasMoneyColumns = debitIndex !== -1 || creditIndex !== -1 || amountIndex !== -1;
  if (dateIndex === -1 || !hasMoneyColumns) {
    return null;
  }

  return {
    dateIndex,
    descriptionIndex: descriptionIndex !== -1 ? descriptionIndex : counterpartyIndex !== -1 ? counterpartyIndex : dateIndex,
    debitIndex: debitIndex !== -1 ? debitIndex : undefined,
    creditIndex: creditIndex !== -1 ? creditIndex : undefined,
    amountIndex: debitIndex === -1 && creditIndex === -1 && amountIndex !== -1 ? amountIndex : undefined,
    typeIndex: typeIndex !== -1 ? typeIndex : undefined,
    balanceIndex: balanceIndex !== -1 ? balanceIndex : undefined,
    counterpartyIndex: counterpartyIndex !== -1 ? counterpartyIndex : undefined,
    categoryIndex: categoryIndex !== -1 ? categoryIndex : undefined,
  };
}

export function buildStatementFromRows(params: {
  rows: string[][];
  mapping: ColumnMapping;
  bankId: BankId;
  currency: string;
  currencySymbol: string;
  fileName: string;
  fileType: 'pdf' | 'csv' | 'xlsx';
  accountName?: string;
}): ParseResult {
  const { rows, mapping, bankId, currency, currencySymbol, fileName, fileType, accountName } = params;
  const transactions: Transaction[] = [];
  let skippedRows = 0;

  const preferMDY = detectPreferMDY(
    rows.map((r) => String(r?.[mapping.dateIndex] ?? '').trim()).filter(Boolean)
  );

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.every((c) => !String(c ?? '').trim())) continue;

    const parsedDate = parseDate(row[mapping.dateIndex], preferMDY);
    if (!parsedDate) {
      skippedRows++;
      continue;
    }

    const rawDesc = String(row[mapping.descriptionIndex] ?? '').trim();
    const rawCounterparty =
      mapping.counterpartyIndex !== undefined ? String(row[mapping.counterpartyIndex] ?? '').trim() : undefined;
    const rawCategory =
      mapping.categoryIndex !== undefined ? String(row[mapping.categoryIndex] ?? '').trim() : undefined;
    const description = rawDesc || rawCounterparty || 'Bank Transaction';

    // Skip opening/closing balance summary rows
    if (/^(opening|closing|brought forward|carried forward)\s+balance$/i.test(description)) {
      skippedRows++;
      continue;
    }

    let amount = 0;
    let type: TransactionType | null = null;

    if (mapping.debitIndex !== undefined || mapping.creditIndex !== undefined) {
      const debitVal = mapping.debitIndex !== undefined ? parseAmount(row[mapping.debitIndex]) : null;
      const creditVal = mapping.creditIndex !== undefined ? parseAmount(row[mapping.creditIndex]) : null;

      if (debitVal !== null && Math.abs(debitVal) > 0) {
        amount = Math.abs(debitVal);
        type = 'debit';
      } else if (creditVal !== null && Math.abs(creditVal) > 0) {
        amount = Math.abs(creditVal);
        type = 'credit';
      }
    } else if (mapping.amountIndex !== undefined) {
      const rawAmtStr = String(row[mapping.amountIndex] ?? '').trim();
      const val = parseAmount(rawAmtStr);
      if (val !== null && Math.abs(val) > 0) {
        amount = Math.abs(val);
        if (mapping.typeIndex !== undefined) {
          const typeStr = String(row[mapping.typeIndex] ?? '').toLowerCase();
          if (/\b(cr|credit|in|inflow|deposit)\b/.test(typeStr)) {
            type = 'credit';
          } else if (/\b(dr|debit|out|outflow|withdrawal)\b/.test(typeStr)) {
            type = 'debit';
          }
        }
        if (!type) {
          if (val < 0 || rawAmtStr.startsWith('-') || /\bdr\b/i.test(rawAmtStr)) {
            type = 'debit';
          } else if (rawAmtStr.startsWith('+') || /\bcr\b/i.test(rawAmtStr)) {
            type = 'credit';
          } else if (/\b(received|inward|credit|deposit|from|salary|refund|cashback)\b/i.test(description)) {
            type = 'credit';
          } else {
            type = 'debit';
          }
        }
      }
    }

    if (!type || amount <= 0) {
      skippedRows++;
      continue;
    }

    const balance =
      mapping.balanceIndex !== undefined ? parseAmount(row[mapping.balanceIndex]) ?? undefined : undefined;

    const counterparty = cleanCounterparty(description, rawCounterparty);
    const category = categorizeTransaction(description, type, rawCategory);

    transactions.push({
      id: `tx-${i}-${parsedDate.date.getTime()}`,
      date: parsedDate.date,
      hasTime: parsedDate.hasTime,
      description,
      counterparty,
      amount,
      type,
      balance,
      category,
      rawCategory,
    });
  }

  if (transactions.length === 0) {
    return {
      status: 'error',
      message: 'No valid transactions could be read from this file.',
      details: 'Verify that the file contains transaction dates and debit/credit amounts.',
    };
  }

  transactions.sort((a, b) => a.date.getTime() - b.date.getTime());

  const statement: ParsedStatement = {
    bank: BANK_REGISTRY[bankId],
    accountName,
    currency,
    currencySymbol,
    transactions,
    fileName,
    fileType,
    periodStart: transactions[0].date,
    periodEnd: transactions[transactions.length - 1].date,
    skippedRows,
  };

  return { status: 'success', statement };
}

function extractAccountName(metaRows: string[][]): string | undefined {
  for (const row of metaRows) {
    const joined = row.join(' ').trim();
    const match = joined.match(/(?:account\s*name|customer\s*name|holder)\s*[:\-]\s*([A-Za-z .'-]{3,45})/i);
    if (match) return match[1].trim();
  }
  return undefined;
}

export async function parseCsvFile(file: File): Promise<ParseResult> {
  const text = await file.text();
  return parseCsvText(text, file.name);
}

export function parseCsvText(text: string, fileName: string): ParseResult {
  const parsed = Papa.parse<string[]>(text, {
    skipEmptyLines: 'greedy',
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    return {
      status: 'error',
      message: 'Could not read CSV file.',
      details: parsed.errors[0]?.message,
    };
  }

  const rawRows = parsed.data.map((r) => r.map((c) => String(c ?? '').trim()));
  return processSpreadsheetRows(rawRows, fileName, 'csv', text);
}

export async function parseExcelFile(file: File): Promise<ParseResult> {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return { status: 'error', message: 'This Excel workbook has no sheets.' };
    }
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
    });
    const stringRows = rawRows.map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '').trim()) : []));
    const fullText = stringRows.slice(0, 40).map((r) => r.join(' ')).join('\n');
    return processSpreadsheetRows(stringRows, file.name, 'xlsx', fullText);
  } catch (err) {
    return {
      status: 'error',
      message: 'Could not parse Excel workbook.',
      details: err instanceof Error ? err.message : String(err),
    };
  }
}

function processSpreadsheetRows(
  rawRows: string[][],
  fileName: string,
  fileType: 'csv' | 'xlsx',
  fullText: string
): ParseResult {
  const cleanedRows = rawRows.filter((r) => r.some((c) => c.trim().length > 0));
  if (cleanedRows.length < 2) {
    return {
      status: 'error',
      message: 'This file does not contain enough rows to build a statement.',
    };
  }

  const { code: currency, symbol: currencySymbol } = detectCurrency(fullText);
  const headerIdx = findHeaderRowIndex(cleanedRows);
  const headers = cleanedRows[headerIdx];
  const dataRows = cleanedRows.slice(headerIdx + 1);
  const accountName = extractAccountName(cleanedRows.slice(0, headerIdx));

  // Detect bank strictly from pre-table metadata + column headers + filename (never from transaction narrations)
  const metadataAndHeaderText = cleanedRows
    .slice(0, headerIdx + 1)
    .map((r) => r.join(' '))
    .join('\n');
  const bankId = detectBankFromText(metadataAndHeaderText, fileName);

  const mapping = inferColumnMapping(headers);
  if (!mapping) {
    return {
      status: 'needs_mapping',
      fileName,
      headers: headers.map((h, i) => h || `Column ${i + 1}`),
      previewRows: dataRows.slice(0, 6),
      allRows: dataRows,
      detectedBank: bankId,
      currency,
      currencySymbol,
    };
  }

  const result = buildStatementFromRows({
    rows: dataRows,
    mapping,
    bankId,
    currency,
    currencySymbol,
    fileName,
    fileType,
    accountName,
  });

  if (result.status === 'error') {
    return {
      status: 'needs_mapping',
      fileName,
      headers: headers.map((h, i) => h || `Column ${i + 1}`),
      previewRows: dataRows.slice(0, 6),
      allRows: dataRows,
      detectedBank: bankId,
      currency,
      currencySymbol,
    };
  }

  return result;
}
