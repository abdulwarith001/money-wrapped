import type { CategoryId, TransactionType } from '../../types/statement';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  color: string;
  bgSoft: string;
}

export const CATEGORY_META: Record<CategoryId, CategoryMeta> = {
  transfers: {
    id: 'transfers',
    label: 'Transfers & P2P',
    color: '#2563EB',
    bgSoft: '#EFF6FF',
  },
  food_dining: {
    id: 'food_dining',
    label: 'Food & Dining',
    color: '#EA580C',
    bgSoft: '#FFF7ED',
  },
  transport: {
    id: 'transport',
    label: 'Rides & Fuel',
    color: '#0891B2',
    bgSoft: '#ECFEFF',
  },
  airtime_data: {
    id: 'airtime_data',
    label: 'Airtime & Data',
    color: '#7C3AED',
    bgSoft: '#F5F3FF',
  },
  bills_utilities: {
    id: 'bills_utilities',
    label: 'Bills & Power',
    color: '#D97706',
    bgSoft: '#FFFBEB',
  },
  shopping_pos: {
    id: 'shopping_pos',
    label: 'Shopping & POS',
    color: '#DB2777',
    bgSoft: '#FDF2F8',
  },
  bank_charges: {
    id: 'bank_charges',
    label: 'Fees & Levies',
    color: '#DC2626',
    bgSoft: '#FEF2F2',
  },
  entertainment: {
    id: 'entertainment',
    label: 'Subscriptions & Fun',
    color: '#4F46E5',
    bgSoft: '#EEF2FF',
  },
  savings_invest: {
    id: 'savings_invest',
    label: 'Savings & Wealth',
    color: '#059669',
    bgSoft: '#ECFDF5',
  },
  income_salary: {
    id: 'income_salary',
    label: 'Income & Credits',
    color: '#0D9488',
    bgSoft: '#F0FDFA',
  },
  other: {
    id: 'other',
    label: 'Everyday Spend',
    color: '#475569',
    bgSoft: '#F1F5F9',
  },
};

export function categorizeTransaction(
  description: string,
  type: TransactionType,
  rawCategory?: string
): CategoryId {
  const text = `${rawCategory ?? ''} ${description}`.toLowerCase();

  // Bank fees, stamp duty, EMTL, VAT, SMS alerts
  if (
    /\b(stamp duty|electronic money transfer levy|emtl|sms alert|sms charge|card maintenance|account maintenance|vat on|commission|transfer fee|nip charge|bank charge|service charge|levy)\b/i.test(
      text
    )
  ) {
    return 'bank_charges';
  }

  // Savings & Investments (OPay OWealth, Kuda Spend+Save, PiggyVest, Cowrywise, Bamboo, Risevest)
  if (
    /\b(owealth|spend\s*\+\s*save|spend and save|fixed savings|target savings|piggyvest|cowrywise|bamboo|risevest|trove|chaka|fairlock|safelock|stash|vault|interest earned|mutual fund)\b/i.test(
      text
    )
  ) {
    return 'savings_invest';
  }

  // Airtime & Data
  if (
    /\b(airtime|mobile data|data bundle|mtn|airtel|glo\b|9mobile|etisalat|spectranet|starlink|smile\s+comm|recharge|top[- ]?up|vtu)\b/i.test(
      text
    )
  ) {
    return 'airtime_data';
  }

  // Bills & Utilities
  if (
    /\b(ekedc|ikedc|aedc|ibedc|phed|kedco|eedc|bedc|electricity|nepa|phcn|prepaid meter|dstv|gotv|startimes|cable tv|water bill|waste|lawma|rent|betting|sportybet|bet9ja|1xbet)\b/i.test(
      text
    )
  ) {
    if (/\b(betting|sportybet|bet9ja|1xbet|betking|msport)\b/i.test(text)) {
      return 'entertainment';
    }
    return 'bills_utilities';
  }

  // Food & Dining
  if (
    /\b(chowdeck|glovo|jumia food|uber eats|chicken republic|kfc|dominos|domino's|cold stone|kilimanjaro|mega chicken|sweet sensation|the place|bukka|restaurant|cafe|bakery|shawarma|suya|pizza|burger|bistro|eatery|supermarket|shoprite|spar|justrite|blenco|bokku|market square|grocer|food)\b/i.test(
      text
    )
  ) {
    return 'food_dining';
  }

  // Transport & Rides
  if (
    /\b(bolt|uber|indrive|rida|lagride|fuel|petrol|filling station|totalenergies|mobil|oando|conoil|nnpc|ardova|flight|air peace|arik|ibom air|dana air|green africa|wakanow|travelstart|toll|lekki toll|transport|ride)\b/i.test(
      text
    )
  ) {
    return 'transport';
  }

  // Subscriptions & Entertainment
  if (
    /\b(netflix|spotify|apple\.com|apple music|youtube|prime video|showmax|cinema|filmhouse|genesis|imax|playstation|steam|xbox|chatgpt|openai|claude|icloud|google one|canva|figma|adobe|club|lounge|bar\b|concert|ticket)\b/i.test(
      text
    )
  ) {
    return 'entertainment';
  }

  // Shopping & POS
  if (
    /\b(pos\b|jumia|konga|temu|aliexpress|amazon|zara|asos|paystack|flutterwave|web payment|card payment|merchant|mall|pharmacy|medplus|healthplus|store|mart)\b/i.test(
      text
    )
  ) {
    return 'shopping_pos';
  }

  if (type === 'credit') {
    if (/\b(salary|payroll|stipend|dividend|refund|cashback|bonus|freelance|invoice|payout)\b/i.test(text)) {
      return 'income_salary';
    }
    if (/\b(transfer|nip|inward|received|trf)\b/i.test(text)) {
      return 'transfers';
    }
    return 'income_salary';
  }

  // Transfers
  if (
    /\b(transfer|nip|trf|sent to|outward|local funds|instant transfer|bank transfer|opay|kuda|palmpay|moniepoint|gtb|access|zenith|uba|first bank)\b/i.test(
      text
    )
  ) {
    return 'transfers';
  }

  return 'other';
}
