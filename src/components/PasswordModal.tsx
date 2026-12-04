import { Lock, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';

interface PasswordModalProps {
  fileName: string;
  incorrectPassword?: boolean;
  isSubmitting: boolean;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}

export function PasswordModal({
  fileName,
  incorrectPassword,
  isSubmitting,
  onSubmit,
  onCancel,
}: PasswordModalProps) {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    onSubmit(password);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-password-title"
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 id="pdf-password-title" className="text-lg font-bold text-slate-900">
                Statement is locked
              </h2>
              <p className="text-xs text-slate-500 truncate max-w-[240px]">{fileName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close password dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          Many banks (like Kuda, GTBank, Access, and OPay) encrypt PDF statements with your account number, phone number, or date of birth. Your password stays strictly in this browser tab.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="statement-password" className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              PDF Password
            </label>
            <input
              id="statement-password"
              type="password"
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter PDF password"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition-all focus:border-slate-900 focus:bg-white"
            />
            {incorrectPassword && (
              <p className="mt-2 text-xs font-medium text-red-600">
                That password did not unlock the PDF. Please try again.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!password.trim() || isSubmitting}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-slate-800 disabled:opacity-50"
            >
              {isSubmitting ? 'Unlocking…' : 'Unlock & Unwrap'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
