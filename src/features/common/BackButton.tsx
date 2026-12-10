/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  label?: string;
  onClick: () => void;
}

export function BackButton({ label = 'Back', onClick }: BackButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors shadow-xs"
    >
      <ArrowLeft className="h-4 w-4 text-emerald-700" />
      <span>{label}</span>
    </button>
  );
}
