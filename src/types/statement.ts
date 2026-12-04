export type BankId =
  | 'opay'
  | 'kuda'
  | 'gtbank'
  | 'access'
  | 'zenith'
  | 'uba'
  | 'palmpay'
  | 'moniepoint'
  | 'firstbank'
  | 'generic';

export interface BankMeta {
  id: BankId;
  name: string;
  shortName: string;
  accent: string;
  accentSoft: string;
  badgeText: string;
}

export type TransactionType = 'credit' | 'debit';

export type CategoryId =
  | 'transfers'
  | 'food_dining'
  | 'transport'
  | 'airtime_data'
  | 'bills_utilities'
  | 'shopping_pos'
  | 'bank_charges'
  | 'entertainment'
  | 'savings_invest'
  | 'income_salary'
  | 'other';

export interface Transaction {
  id: string;
  date: Date;
  hasTime: boolean;
  description: string;
  counterparty: string;
  amount: number; // Always positive
  type: TransactionType;
  balance?: number;
  category: CategoryId;
  rawCategory?: string;
  reference?: string;
}

export interface ParsedStatement {
  bank: BankMeta;
  accountName?: string;
  currency: string;
  currencySymbol: string;
  transactions: Transaction[];
  fileName: string;
  fileType: 'pdf' | 'csv' | 'xlsx';
  periodStart: Date;
  periodEnd: Date;
  skippedRows: number;
}

export interface ColumnMapping {
  dateIndex: number;
  descriptionIndex: number;
  amountIndex?: number; // Single signed amount column
  debitIndex?: number;
  creditIndex?: number;
  typeIndex?: number; // Explicit CR/DR or Credit/Debit column
  balanceIndex?: number;
  counterpartyIndex?: number;
  categoryIndex?: number;
}

export type ParseResult =
  | { status: 'success'; statement: ParsedStatement }
  | { status: 'needs_password'; fileName: string; incorrectPassword?: boolean }
  | {
      status: 'needs_mapping';
      fileName: string;
      headers: string[];
      previewRows: string[][];
      allRows: string[][];
      detectedBank: BankId;
      currency: string;
      currencySymbol: string;
    }
  | { status: 'error'; message: string; details?: string; diagnostics?: string };

export interface MonthlyBucket {
  key: string; // YYYY-MM
  label: string; // Jan, Feb...
  fullLabel: string; // January 2025
  inflow: number;
  outflow: number;
  net: number;
  txCount: number;
}

export interface CategorySummary {
  id: CategoryId;
  label: string;
  color: string;
  bgSoft: string;
  total: number;
  count: number;
  percentage: number;
}

export interface CounterpartySummary {
  name: string;
  total: number;
  count: number;
  lastDate: Date;
}

export interface Archetype {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  accent: string;
  accentSoft: string;
  traits: string[];
  metricHighlight: string;
}

export interface MoneyAgeProfile {
  age: number;
  label: string;
  quip: string;
  reasons: string[];
}

export interface WrappedAnalytics {
  statement: ParsedStatement;
  totalTransactions: number;
  creditCount: number;
  debitCount: number;
  totalInflow: number;
  totalOutflow: number;
  netFlow: number;
  savingsRate: number; // percentage of inflow retained (can be negative)
  averageDebit: number;
  averageCredit: number;
  activeDays: number;
  spanDays: number;
  monthly: MonthlyBucket[];
  peakSpendMonth: MonthlyBucket | null;
  peakInflowMonth: MonthlyBucket | null;
  peakSpendDay: { date: Date; total: number; count: number } | null;
  busiestDayOfWeek: { day: string; count: number; spend: number } | null;
  weekdayBreakdown: { day: string; short: string; count: number; spend: number }[];
  streaks: {
    longestActiveSpendStreak: number;
    longestNoSpendStreak: number;
    noSpendDays: number;
  };
  categories: CategorySummary[];
  topRecipients: CounterpartySummary[];
  topSenders: CounterpartySummary[];
  selfTransfers: { total: number; count: number };
  largestDebit: Transaction | null;
  largestCredit: Transaction | null;
  smallLeaks: {
    bankChargesTotal: number;
    bankChargesCount: number;
    airtimeDataTotal: number;
    airtimeDataCount: number;
    microTransfersTotal: number;
    microTransfersCount: number;
    microThreshold: number;
    combinedTotal: number;
  };
  timeOfDay: {
    hasTimeData: boolean;
    nightOwlCount: number; // 10pm - 4am
    nightOwlSpend: number;
    nightOwlPercent: number;
    peakHour: number | null;
  };
  archetype: Archetype;
  moneyAge: MoneyAgeProfile;
}
