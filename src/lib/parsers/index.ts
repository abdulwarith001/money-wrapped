import type { ParseResult } from '../../types/statement';
import { parsePdfFile } from './pdfParser';
import { buildStatementFromRows, parseCsvFile, parseExcelFile } from './spreadsheetParser';

export { buildStatementFromRows };

export async function parseStatementFile(file: File, options?: { password?: string }): Promise<ParseResult> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    return parsePdfFile(file, options?.password);
  }
  if (lower.endsWith('.csv') || file.type === 'text/csv') {
    return parseCsvFile(file);
  }
  if (
    lower.endsWith('.xlsx') ||
    lower.endsWith('.xls') ||
    file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    file.type === 'application/vnd.ms-excel'
  ) {
    return parseExcelFile(file);
  }

  return {
    status: 'error',
    message: 'Unsupported file format.',
    details: 'Upload a bank statement in PDF, CSV, or Excel (.xlsx / .xls) format.',
  };
}
