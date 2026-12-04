import { Table2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ColumnMapping } from '../types/statement';

interface ColumnMapperModalProps {
  fileName: string;
  headers: string[];
  previewRows: string[][];
  onConfirm: (mapping: ColumnMapping) => void;
  onCancel: () => void;
}

export function ColumnMapperModal({
  fileName,
  headers,
  previewRows,
  onConfirm,
  onCancel,
}: ColumnMapperModalProps) {
  const [dateIndex, setDateIndex] = useState<number>(0);
  const [descriptionIndex, setDescriptionIndex] = useState<number>(Math.min(1, headers.length - 1));
  const [mode, setMode] = useState<'split' | 'single'>('split');
  const [debitIndex, setDebitIndex] = useState<number>(Math.min(2, headers.length - 1));
  const [creditIndex, setCreditIndex] = useState<number>(Math.min(3, headers.length - 1));
  const [amountIndex, setAmountIndex] = useState<number>(Math.min(2, headers.length - 1));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const mapping: ColumnMapping = {
      dateIndex,
      descriptionIndex,
      ...(mode === 'split'
        ? { debitIndex, creditIndex }
        : { amountIndex }),
    };
    onConfirm(mapping);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mapper-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <Table2 className="h-5 w-5" />
            </div>
            <div>
              <h2 id="mapper-title" className="text-lg font-bold text-slate-900">
                Match your bank&apos;s columns
              </h2>
              <p className="text-xs text-slate-500">{fileName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close column mapper"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-3 text-sm text-slate-600">
          This bank uses custom column names. Tell us which columns hold the date, description, and amounts so we can parse every transaction accurately.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Date Column
              </label>
              <select
                value={dateIndex}
                onChange={(e) => setDateIndex(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
              >
                {headers.map((h, i) => (
                  <option key={i} value={i}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Description / Narration
              </label>
              <select
                value={descriptionIndex}
                onChange={(e) => setDescriptionIndex(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
              >
                {headers.map((h, i) => (
                  <option key={i} value={i}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('split')}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                mode === 'split' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Separate Debit &amp; Credit Columns
            </button>
            <button
              type="button"
              onClick={() => setMode('single')}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                mode === 'single' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Single Signed Amount Column
            </button>
          </div>

          {mode === 'split' ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Money Out / Debit
                </label>
                <select
                  value={debitIndex}
                  onChange={(e) => setDebitIndex(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
                >
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Money In / Credit
                </label>
                <select
                  value={creditIndex}
                  onChange={(e) => setCreditIndex(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
                >
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Amount Column
              </label>
              <select
                value={amountIndex}
                onChange={(e) => setAmountIndex(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
              >
                {headers.map((h, i) => (
                  <option key={i} value={i}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Live data preview */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  {headers.map((h, i) => (
                    <th key={i} className="whitespace-nowrap px-3 py-2 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.slice(0, 4).map((row, rIdx) => (
                  <tr key={rIdx}>
                    {headers.map((_, cIdx) => (
                      <td key={cIdx} className="max-w-[160px] truncate px-3 py-2 text-slate-700">
                        {row[cIdx] ?? ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-slate-800"
            >
              Parse Statement
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
