'use client'

import type { EloComputeMode } from '@/app/lib/data'

type Props = {
    value: EloComputeMode
    onChange: (mode: EloComputeMode) => void
    className?: string
}

export default function EloModelSwitch({ value, onChange, className = '' }: Props) {
    return (
        <div
            className={`inline-flex w-full max-w-full sm:w-auto rounded-xl border border-white/10 p-0.5 text-[11px] sm:text-xs font-medium bg-white/[0.04] ${className}`}
            role="group"
            aria-label="Modelo de Elo"
        >
            <button
                type="button"
                onClick={() => onChange('team')}
                className={`flex-1 sm:flex-none px-2 sm:px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap ${
                    value === 'team' ? 'bg-[var(--accent)] text-white shadow-sm' : 'text-muted hover:bg-white/[0.06] hover:text-[var(--foreground)]'
                }`}
            >
                Equipa
            </button>
            <button
                type="button"
                onClick={() => onChange('opponentAvg')}
                className={`flex-1 sm:flex-none px-2 sm:px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap ${
                    value === 'opponentAvg' ? 'bg-[var(--accent)] text-white shadow-sm' : 'text-muted hover:bg-white/[0.06] hover:text-[var(--foreground)]'
                }`}
            >
                vs média adv.
            </button>
        </div>
    )
}