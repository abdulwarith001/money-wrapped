import type {
  Archetype,
  CategoryId,
  CategorySummary,
  CounterpartySummary,
  MoneyAgeProfile,
  MonthlyBucket,
  ParsedStatement,
  Transaction,
  WrappedAnalytics,
} from '../../types/statement';
import { CATEGORY_META } from './categorizer';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = [
  { day: 'Sunday', short: 'Sun' },
  { day: 'Monday', short: 'Mon' },
  { day: 'Tuesday', short: 'Tue' },
  { day: 'Wednesday', short: 'Wed' },
  { day: 'Thursday', short: 'Thu' },
  { day: 'Friday', short: 'Fri' },
  { day: 'Saturday', short: 'Sat' },
];

function toDayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toMonthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function isSelfTransfer(counterparty: string, description: string, accountName?: string): boolean {
  if (
    /\b(transfer\s+to\s+self|self\s+transfer|to\s+self|auto-?save\s+to\s+owealth|withdrawal\s+and\s+payment|cashbox\s+(?:auto\s+)?save|cashbox\s+withdraw|spend\s*&\s*save)\b/i.test(
      description
    )
  ) {
    return true;
  }
  if (!accountName) return false;
  const accountTokens = accountName
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  if (accountTokens.length === 0) return false;

  const cpLower = counterparty.toLowerCase();
  const matches = accountTokens.filter((token) => cpLower.includes(token));
  return accountTokens.length >= 2 ? matches.length >= 2 : matches.length === 1;
}

function deriveArchetype(params: {
  savingsRate: number;
  savingsShare: number;
  nightOwlPercent: number;
  hasTimeData: boolean;
  topCategory: CategorySummary | undefined;
  transferShare: number;
  foodShare: number;
  microShare: number;
  debitCount: number;
  spanDays: number;
  currencySymbol: string;
  totalOutflow: number;
}): Archetype {
  const {
    savingsRate,
    savingsShare,
    nightOwlPercent,
    hasTimeData,
    topCategory,
    transferShare,
    foodShare,
    microShare,
    debitCount,
    spanDays,
  } = params;

  if (savingsRate >= 28 || savingsShare >= 25) {
    return {
      id: 'vault-architect',
      title: 'The Vault Architect',
      subtitle: 'Disciplined. Unbothered. Compounding.',
      description:
        'While others panic-transfer by mid-month, you consistently routed serious money into savings and retention. Your future self owes you a thank-you.',
      accent: '#059669',
      accentSoft: '#ECFDF5',
      traits: ['High Retention', 'Wealth Builder', 'Quietly Liquid'],
      metricHighlight:
        savingsShare >= 25
          ? `${Math.round(savingsShare)}% routed to savings & wealth`
          : `${Math.round(savingsRate)}% of inflows retained`,
    };
  }

  if (hasTimeData && nightOwlPercent >= 22) {
    return {
      id: 'midnight-mover',
      title: 'The Midnight Mover',
      subtitle: 'When the city sleeps, your alerts wake up.',
      description:
        'A notable slice of your transfers and card taps happened after 10 PM. Late-night cravings, midnight bills, or nocturnal deals — you move on your own clock.',
      accent: '#4F46E5',
      accentSoft: '#EEF2FF',
      traits: ['After-Hours Active', 'Nocturnal Taps', 'Zero Curfew'],
      metricHighlight: `${Math.round(nightOwlPercent)}% of debits after 10 PM`,
    };
  }

  if (foodShare >= 18 || topCategory?.id === 'food_dining') {
    return {
      id: 'soft-life-connoisseur',
      title: 'The Soft Life Connoisseur',
      subtitle: 'Good food first, spreadsheets later.',
      description:
        'You do not play about nourishment. Restaurants, deliveries, and quick bites claimed a prime spot on your ledger — and honestly, you earned every plate.',
      accent: '#EA580C',
      accentSoft: '#FFF7ED',
      traits: ['Well Fed', 'Delivery Regular', 'Treat-Yourself Energy'],
      metricHighlight: `${Math.round(foodShare)}% spent on food & dining`,
    };
  }

  if (transferShare >= 55) {
    return {
      id: 'the-plug',
      title: 'The Generous Plug',
      subtitle: '"Send your account number" is your love language.',
      description:
        'More than half your outflows went straight into bank transfers. Whether it is family, vendors, or splitting bills, money moves fast when it hits your account.',
      accent: '#2563EB',
      accentSoft: '#EFF6FF',
      traits: ['Instant Transfer Pro', 'High Velocity', 'Always Sorting'],
      metricHighlight: `${Math.round(transferShare)}% via transfers`,
    };
  }

  if (microShare >= 22 || debitCount / Math.max(spanDays, 1) >= 2.2) {
    return {
      id: 'tap-virtuoso',
      title: 'The Rapid-Fire Tapper',
      subtitle: 'Death by a thousand "it is just small money" debits.',
      description:
        'Your statement reads like a drumroll of quick POS taps, airtime top-ups, and small transfers. Individually tiny, collectively iconic.',
      accent: '#7C3AED',
      accentSoft: '#F5F3FF',
      traits: ['High Frequency', 'Micro-Spender', 'Always Online'],
      metricHighlight: `${(debitCount / Math.max(spanDays, 1)).toFixed(1)} debits per day`,
    };
  }

  return {
    id: 'balanced-operator',
    title: 'The Balanced Operator',
    subtitle: 'Steady rhythm, intentional moves.',
    description:
      'No single habit hijacked your statement. You spread your spending evenly across essentials, transfers, and lifestyle without losing the plot.',
    accent: '#0891B2',
    accentSoft: '#ECFEFF',
    traits: ['Diversified Spend', 'Steady Cadence', 'In Control'],
    metricHighlight: topCategory ? `Top lane: ${topCategory.label}` : 'Evenly distributed',
  };
}

function computeMoneyAge(params: {
  savingsRate: number;
  savingsShare: number;
  billsShare: number;
  foodShare: number;
  nightOwlPercent: number;
  hasTimeData: boolean;
  debitsPerDay: number;
  microShare: number;
  noSpendRatio: number;
}): MoneyAgeProfile {
  const {
    savingsRate,
    savingsShare,
    billsShare,
    foodShare,
    nightOwlPercent,
    hasTimeData,
    debitsPerDay,
    microShare,
    noSpendRatio,
  } = params;

  let age = 27;
  const reasons: string[] = [];

  if (savingsShare >= 25) {
    age += Math.min(16, Math.round(savingsShare * 0.42));
    reasons.push(`${Math.round(savingsShare)}% routed into savings & wealth`);
  } else if (savingsRate >= 25) {
    age += Math.min(14, Math.round(savingsRate * 0.35));
    reasons.push(`${Math.round(savingsRate)}% of inflows kept untouched`);
  }

  if (billsShare >= 7) {
    age += 6;
    reasons.push(`${Math.round(billsShare)}% spent on bills & utilities`);
  }

  if (noSpendRatio >= 0.4) {
    age += 4;
    reasons.push(`${Math.round(noSpendRatio * 100)}% calm zero-spend days`);
  }

  if (hasTimeData && nightOwlPercent >= 18) {
    age -= Math.min(8, Math.round(nightOwlPercent * 0.3));
    reasons.push(`${Math.round(nightOwlPercent)}% of debits happened after 10 PM`);
  }

  if (foodShare >= 14) {
    age -= 5;
    reasons.push(`${Math.round(foodShare)}% went straight to food & dining`);
  }

  if (debitsPerDay >= 2.5) {
    age -= 4;
    reasons.push(`${debitsPerDay.toFixed(1)} debits a day keeps you young`);
  } else if (microShare >= 22) {
    age -= 3;
    reasons.push(`${Math.round(microShare)}% spent on rapid micro-taps`);
  }

  const finalAge = Math.max(18, Math.min(64, Math.round(age)));

  if (reasons.length === 0) {
    reasons.push('Steady, balanced spending habits across the period');
  }

  if (finalAge >= 42) {
    return {
      age: finalAge,
      label: 'Old Money Discipline',
      quip: 'Emotionally, you already own property and sleep by 9:30 PM.',
      reasons: reasons.slice(0, 2),
    };
  }
  if (finalAge >= 33) {
    return {
      age: finalAge,
      label: 'Quietly Put Together',
      quip: 'Savings moving, priorities sorted, zero panic transfers.',
      reasons: reasons.slice(0, 2),
    };
  }
  if (finalAge >= 25) {
    return {
      age: finalAge,
      label: 'Prime Soft-Life Era',
      quip: 'Handling business by day, rewarding yourself by night.',
      reasons: reasons.slice(0, 2),
    };
  }
  return {
    age: finalAge,
    label: 'Main Character Energy',
    quip: 'Fast taps, late alerts, and living strictly in the moment.',
    reasons: reasons.slice(0, 2),
  };
}

export function computeWrappedAnalytics(statement: ParsedStatement): WrappedAnalytics {
  const { transactions, periodStart, periodEnd, currencySymbol } = statement;

  let totalInflow = 0;
  let totalOutflow = 0;
  let creditCount = 0;
  let debitCount = 0;

  let largestDebit: Transaction | null = null;
  let largestCredit: Transaction | null = null;

  const monthlyMap = new Map<string, MonthlyBucket>();
  const daySpendMap = new Map<string, { date: Date; total: number; count: number }>();
  const activeDaySet = new Set<string>();
  const spendDaySet = new Set<string>();
  const weekdayStats = WEEKDAYS.map((w) => ({ ...w, count: 0, spend: 0 }));

  const categoryTotals = new Map<CategoryId, { total: number; count: number }>();
  const recipientMap = new Map<string, CounterpartySummary>();
  const allRecipientMap = new Map<string, CounterpartySummary>();
  const senderMap = new Map<string, CounterpartySummary>();
  let selfTransfersTotal = 0;
  let selfTransfersCount = 0;

  let bankChargesTotal = 0;
  let bankChargesCount = 0;
  let airtimeDataTotal = 0;
  let airtimeDataCount = 0;
  let microTransfersTotal = 0;
  let microTransfersCount = 0;

  // Determine a sensible micro-spend threshold based on currency
  const microThreshold = statement.currency === 'NGN' ? 5000 : 15;

  let hasTimeData = false;
  let nightOwlCount = 0;
  let nightOwlSpend = 0;
  const hourCounts = new Array<number>(24).fill(0);

  for (const tx of transactions) {
    const dayKey = toDayKey(tx.date);
    activeDaySet.add(dayKey);

    const mKey = toMonthKey(tx.date);
    let bucket = monthlyMap.get(mKey);
    if (!bucket) {
      bucket = {
        key: mKey,
        label: SHORT_MONTHS[tx.date.getMonth()],
        fullLabel: `${FULL_MONTHS[tx.date.getMonth()]} ${tx.date.getFullYear()}`,
        inflow: 0,
        outflow: 0,
        net: 0,
        txCount: 0,
      };
      monthlyMap.set(mKey, bucket);
    }
    bucket.txCount += 1;

    if (tx.hasTime) {
      hasTimeData = true;
      const h = tx.date.getHours();
      hourCounts[h] += 1;
      if (tx.type === 'debit' && (h >= 22 || h < 4)) {
        nightOwlCount += 1;
        nightOwlSpend += tx.amount;
      }
    }

    if (tx.type === 'credit') {
      creditCount += 1;
      totalInflow += tx.amount;
      bucket.inflow += tx.amount;
      if (!largestCredit || tx.amount > largestCredit.amount) {
        largestCredit = tx;
      }

      const senderKey = tx.counterparty.toLowerCase();
      if (senderKey !== 'unknown') {
        const existing = senderMap.get(senderKey);
        if (existing) {
          existing.total += tx.amount;
          existing.count += 1;
          if (tx.date > existing.lastDate) existing.lastDate = tx.date;
        } else {
          senderMap.set(senderKey, {
            name: tx.counterparty,
            total: tx.amount,
            count: 1,
            lastDate: tx.date,
          });
        }
      }
    } else {
      debitCount += 1;
      totalOutflow += tx.amount;
      bucket.outflow += tx.amount;
      spendDaySet.add(dayKey);

      if (!largestDebit || tx.amount > largestDebit.amount) {
        largestDebit = tx;
      }

      // Day spend
      const dayEntry = daySpendMap.get(dayKey);
      if (dayEntry) {
        dayEntry.total += tx.amount;
        dayEntry.count += 1;
      } else {
        daySpendMap.set(dayKey, { date: tx.date, total: tx.amount, count: 1 });
      }

      // Weekday
      const wd = tx.date.getDay();
      weekdayStats[wd].count += 1;
      weekdayStats[wd].spend += tx.amount;

      // Category
      const cat = categoryTotals.get(tx.category) ?? { total: 0, count: 0 };
      cat.total += tx.amount;
      cat.count += 1;
      categoryTotals.set(tx.category, cat);

      // Small-small leaks
      if (tx.category === 'bank_charges') {
        bankChargesTotal += tx.amount;
        bankChargesCount += 1;
      } else if (tx.category === 'airtime_data') {
        airtimeDataTotal += tx.amount;
        airtimeDataCount += 1;
      } else if (tx.amount <= microThreshold) {
        microTransfersTotal += tx.amount;
        microTransfersCount += 1;
      }

      // Top recipients (ignore generic bank charges; separate self-transfers so Top Circle spotlights external people/merchants)
      const recKey = tx.counterparty.toLowerCase();
      if (recKey !== 'unknown' && tx.category !== 'bank_charges') {
        const updateMap = (map: Map<string, CounterpartySummary>) => {
          const existing = map.get(recKey);
          if (existing) {
            existing.total += tx.amount;
            existing.count += 1;
            if (tx.date > existing.lastDate) existing.lastDate = tx.date;
          } else {
            map.set(recKey, {
              name: tx.counterparty,
              total: tx.amount,
              count: 1,
              lastDate: tx.date,
            });
          }
        };

        updateMap(allRecipientMap);
        if (isSelfTransfer(tx.counterparty, tx.description, statement.accountName)) {
          selfTransfersTotal += tx.amount;
          selfTransfersCount += 1;
        } else {
          updateMap(recipientMap);
        }
      }
    }
  }

  const monthly = Array.from(monthlyMap.values())
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((b) => ({ ...b, net: b.inflow - b.outflow }));

  const peakSpendMonth =
    monthly.length > 0 ? monthly.reduce((best, cur) => (cur.outflow > best.outflow ? cur : best), monthly[0]) : null;
  const peakInflowMonth =
    monthly.length > 0 ? monthly.reduce((best, cur) => (cur.inflow > best.inflow ? cur : best), monthly[0]) : null;

  let peakSpendDay: { date: Date; total: number; count: number } | null = null;
  for (const entry of daySpendMap.values()) {
    if (!peakSpendDay || entry.total > peakSpendDay.total) {
      peakSpendDay = entry;
    }
  }

  const busiestDayOfWeek =
    debitCount > 0
      ? weekdayStats.reduce((best, cur) => (cur.spend > best.spend ? cur : best), weekdayStats[0])
      : null;

  // Compute streaks across the statement's date span (capped at 730 days to keep instant)
  const startMidnight = new Date(periodStart.getFullYear(), periodStart.getMonth(), periodStart.getDate());
  const endMidnight = new Date(periodEnd.getFullYear(), periodEnd.getMonth(), periodEnd.getDate());
  const spanDays = Math.max(1, Math.round((endMidnight.getTime() - startMidnight.getTime()) / 86400000) + 1);

  let longestActiveSpendStreak = 0;
  let longestNoSpendStreak = 0;
  let noSpendDays = 0;
  let curActive = 0;
  let curNoSpend = 0;

  const walkDays = Math.min(spanDays, 730);
  for (let d = 0; d < walkDays; d++) {
    const dt = new Date(startMidnight.getTime() + d * 86400000);
    const key = toDayKey(dt);
    if (spendDaySet.has(key)) {
      curActive += 1;
      curNoSpend = 0;
      if (curActive > longestActiveSpendStreak) longestActiveSpendStreak = curActive;
    } else {
      noSpendDays += 1;
      curNoSpend += 1;
      curActive = 0;
      if (curNoSpend > longestNoSpendStreak) longestNoSpendStreak = curNoSpend;
    }
  }

  const categories: CategorySummary[] = Array.from(categoryTotals.entries())
    .map(([id, data]) => {
      const meta = CATEGORY_META[id];
      return {
        id,
        label: meta.label,
        color: meta.color,
        bgSoft: meta.bgSoft,
        total: data.total,
        count: data.count,
        percentage: totalOutflow > 0 ? (data.total / totalOutflow) * 100 : 0,
      };
    })
    .sort((a, b) => b.total - a.total);

  const externalRecipients = Array.from(recipientMap.values()).sort((a, b) => b.total - a.total);
  const topRecipients = (
    externalRecipients.length > 0
      ? externalRecipients
      : Array.from(allRecipientMap.values()).sort((a, b) => b.total - a.total)
  ).slice(0, 6);

  const topSenders = Array.from(senderMap.values())
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  const netFlow = totalInflow - totalOutflow;
  const savingsRate = totalInflow > 0 ? (netFlow / totalInflow) * 100 : 0;
  const nightOwlPercent = debitCount > 0 ? (nightOwlCount / debitCount) * 100 : 0;

  let peakHour: number | null = null;
  if (hasTimeData) {
    let bestH = 0;
    for (let h = 1; h < 24; h++) {
      if (hourCounts[h] > hourCounts[bestH]) bestH = h;
    }
    peakHour = bestH;
  }

  const transferShare = categories.find((c) => c.id === 'transfers')?.percentage ?? 0;
  const foodShare = categories.find((c) => c.id === 'food_dining')?.percentage ?? 0;
  const savingsShare = categories.find((c) => c.id === 'savings_invest')?.percentage ?? 0;
  const billsShare = categories.find((c) => c.id === 'bills_utilities')?.percentage ?? 0;
  const microShare = totalOutflow > 0 ? ((microTransfersTotal + airtimeDataTotal) / totalOutflow) * 100 : 0;

  const archetype = deriveArchetype({
    savingsRate,
    savingsShare,
    nightOwlPercent,
    hasTimeData,
    topCategory: categories[0],
    transferShare,
    foodShare,
    microShare,
    debitCount,
    spanDays,
    currencySymbol,
    totalOutflow,
  });

  const moneyAge = computeMoneyAge({
    savingsRate,
    savingsShare,
    billsShare,
    foodShare,
    nightOwlPercent,
    hasTimeData,
    debitsPerDay: debitCount / Math.max(spanDays, 1),
    microShare,
    noSpendRatio: noSpendDays / Math.max(walkDays, 1),
  });

  return {
    statement,
    totalTransactions: transactions.length,
    creditCount,
    debitCount,
    totalInflow,
    totalOutflow,
    netFlow,
    savingsRate,
    averageDebit: debitCount > 0 ? totalOutflow / debitCount : 0,
    averageCredit: creditCount > 0 ? totalInflow / creditCount : 0,
    activeDays: activeDaySet.size,
    spanDays,
    monthly,
    peakSpendMonth,
    peakInflowMonth,
    peakSpendDay,
    busiestDayOfWeek,
    weekdayBreakdown: weekdayStats,
    streaks: {
      longestActiveSpendStreak,
      longestNoSpendStreak,
      noSpendDays,
    },
    categories,
    topRecipients,
    topSenders,
    selfTransfers: {
      total: selfTransfersTotal,
      count: selfTransfersCount,
    },
    largestDebit,
    largestCredit,
    smallLeaks: {
      bankChargesTotal,
      bankChargesCount,
      airtimeDataTotal,
      airtimeDataCount,
      microTransfersTotal,
      microTransfersCount,
      microThreshold,
      combinedTotal: bankChargesTotal + airtimeDataTotal + microTransfersTotal,
    },
    timeOfDay: {
      hasTimeData,
      nightOwlCount,
      nightOwlSpend,
      nightOwlPercent,
      peakHour,
    },
    archetype,
    moneyAge,
  };
}
