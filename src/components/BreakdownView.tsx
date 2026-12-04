import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORY_META } from '../lib/analytics/categorizer';
import { soundEngine } from '../lib/audio/soundEngine';
import { formatDateRange, formatFullDate, formatMoney } from '../lib/utils/format';
import type { CategoryId, WrappedAnalytics } from '../types/statement';

interface BreakdownViewProps {
  analytics: WrappedAnalytics;
  hideAmounts: boolean;
  onToggleHideAmounts: () => void;
  onBackToStory: () => void;
  onReset: () => void;
}

export function BreakdownView({
  analytics,
  hideAmounts,
  onToggleHideAmounts,
  onBackToStory,
  onReset,
}: BreakdownViewProps) {
  const { statement } = analytics;
  const sym = statement.currencySymbol;
  const bank = statement.bank;

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'debit' | 'credit'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategoryId>('all');

  const filteredTx = useMemo(() => {
    const q = query.trim().toLowerCase();
    return statement.transactions
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          tx.description.toLowerCase().includes(q) ||
          tx.counterparty.toLowerCase().includes(q) ||
          CATEGORY_META[tx.category].label.toLowerCase().includes(q)
        );
      })
      .slice()
      .reverse();
  }, [statement.transactions, query, typeFilter, categoryFilter]);

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#0B0F17]">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onBackToStory();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Replay Wrapped
            </button>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold text-slate-950 sm:text-base">
                  Full Statement Breakdown
                </h1>
                <span
                  style={{ backgroundColor: bank.accentSoft, color: bank.badgeText }}
                  className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                >
                  {bank.name}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {formatDateRange(statement.periodStart, statement.periodEnd)} ·{' '}
                {analytics.totalTransactions.toLocaleString()} transactions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onToggleHideAmounts();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              {hideAmounts ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {hideAmounts ? 'Show Amounts' : 'Hide Amounts'}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playTap();
                onReset();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Statement
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8">
        {/* KPI Row */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
            <p className="text-xs font-semibold text-slate-500">Total Money In</p>
            <p className="font-display-num mt-1.5 text-2xl font-bold text-emerald-700">
              {formatMoney(analytics.totalInflow, sym, { hide: hideAmounts })}
            </p>
            <p className="mt-1 text-xs text-slate-400">{analytics.creditCount} credit entries</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
            <p className="text-xs font-semibold text-slate-500">Total Money Out</p>
            <p className="font-display-num mt-1.5 text-2xl font-bold text-rose-600">
              {formatMoney(analytics.totalOutflow, sym, { hide: hideAmounts })}
            </p>
            <p className="mt-1 text-xs text-slate-400">{analytics.debitCount} debit entries</p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
            <p className="text-xs font-semibold text-slate-500">Net Cashflow</p>
            <p
              className={`font-display-num mt-1.5 text-2xl font-bold ${
                analytics.netFlow >= 0 ? 'text-slate-950' : 'text-rose-600'
              }`}
            >
              {analytics.netFlow >= 0 ? '+' : ''}
              {formatMoney(analytics.netFlow, sym, { hide: hideAmounts })}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {analytics.totalInflow > 0 ? `${Math.round(analytics.savingsRate)}% retention` : '—'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
            <p className="text-xs font-semibold text-slate-500">Money Persona</p>
            <p className="mt-1.5 text-lg font-extrabold text-slate-950">
              {analytics.archetype.title}
            </p>
            <p className="mt-1 text-xs font-medium" style={{ color: analytics.archetype.accent }}>
              {analytics.archetype.metricHighlight}
            </p>
          </div>
        </section>

        {/* Categories + Monthly Grid */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">
              Spending by Category
            </h2>
            <div className="mt-4 space-y-3.5">
              {analytics.categories.map((cat) => (
                <div key={cat.id}>
                  <div className="flex items-center justify-between text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setCategoryFilter(categoryFilter === cat.id ? 'all' : cat.id)}
                      className="flex items-center gap-2 text-slate-800 hover:underline"
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                      {cat.label}
                      <span className="font-normal text-slate-400">({cat.count})</span>
                    </button>
                    <span className="font-display-num text-slate-900">
                      {formatMoney(cat.total, sym, { hide: hideAmounts })} · {Math.round(cat.percentage)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      style={{ width: `${Math.max(3, cat.percentage)}%`, backgroundColor: cat.color }}
                      className="h-full rounded-full"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-400">
              Monthly Cashflow
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-slate-400">
                  <tr>
                    <th className="pb-2 font-semibold">Month</th>
                    <th className="pb-2 text-right font-semibold">Inflow</th>
                    <th className="pb-2 text-right font-semibold">Outflow</th>
                    <th className="pb-2 text-right font-semibold">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analytics.monthly.map((m) => (
                    <tr key={m.key}>
                      <td className="py-2.5 font-bold text-slate-800">{m.fullLabel}</td>
                      <td className="font-display-num py-2.5 text-right font-semibold text-emerald-700">
                        {formatMoney(m.inflow, sym, { compact: true, hide: hideAmounts })}
                      </td>
                      <td className="font-display-num py-2.5 text-right font-semibold text-rose-600">
                        {formatMoney(m.outflow, sym, { compact: true, hide: hideAmounts })}
                      </td>
                      <td
                        className={`font-display-num py-2.5 text-right font-bold ${
                          m.net >= 0 ? 'text-slate-900' : 'text-rose-600'
                        }`}
                      >
                        {m.net >= 0 ? '+' : ''}
                        {formatMoney(m.net, sym, { compact: true, hide: hideAmounts })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Searchable Transaction Ledger */}
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xs">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-extrabold text-slate-950">Parsed Transactions</h2>
              <p className="text-xs text-slate-500">
                Showing {filteredTx.length.toLocaleString()} of {statement.transactions.length.toLocaleString()} entries
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search narration or recipient…"
                  className="w-56 rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-8 text-xs text-slate-900 outline-none focus:border-slate-900 focus:bg-white"
                />
              </div>

              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'all' | 'debit' | 'credit')}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="all">All Types</option>
                <option value="debit">Debits Only</option>
                <option value="credit">Credits Only</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as 'all' | CategoryId)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <option value="all">All Categories</option>
                {Object.values(CATEGORY_META).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200/80 text-slate-400">
                <tr>
                  <th className="pb-2.5 font-semibold">Date</th>
                  <th className="pb-2.5 font-semibold">Counterparty &amp; Narration</th>
                  <th className="pb-2.5 font-semibold">Category</th>
                  <th className="pb-2.5 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTx.slice(0, 200).map((tx) => {
                  const cat = CATEGORY_META[tx.category];
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/80">
                      <td className="whitespace-nowrap py-3 pr-4 font-medium text-slate-500">
                        {formatFullDate(tx.date)}
                      </td>
                      <td className="max-w-md py-3 pr-4">
                        <p className="font-bold text-slate-900">{tx.counterparty}</p>
                        <p className="truncate text-[11px] text-slate-500">{tx.description}</p>
                      </td>
                      <td className="whitespace-nowrap py-3 pr-4">
                        <span
                          style={{ backgroundColor: cat.bgSoft, color: cat.color }}
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        >
                          {cat.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap py-3 text-right">
                        <span
                          className={`font-display-num inline-flex items-center gap-1 font-bold ${
                            tx.type === 'credit' ? 'text-emerald-700' : 'text-slate-950'
                          }`}
                        >
                          {tx.type === 'credit' ? (
                            <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5 text-rose-500" />
                          )}
                          {tx.type === 'credit' ? '+' : '-'}
                          {formatMoney(tx.amount, sym, { hide: hideAmounts })}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filteredTx.length > 200 && (
              <p className="mt-4 text-center text-xs text-slate-400">
                Showing first 200 matching transactions — refine search to inspect older entries.
              </p>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
