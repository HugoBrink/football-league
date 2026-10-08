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
            className={`inline-flex rounded-lg border border-gray-200 p-0.5 text-xs font-medium bg-white ${className}`}
            role="group"
            aria-label="Modelo de Elo"
        >
            <button
                type="button"
                onClick={() => onChange('team')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                    value === 'team' ? 'bg-gray-800 text-white' : 'text-gray-600 hover:bg-gray-50'
                }`}
            >
                Equipa
            </button>
            <button
                type="button"
                onClick={() => onChange('opponentAvg')}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                    value === 'opponentAvg' ? 'bg-gray-800 text-white' : 'text-gray-600 hover:bg-gray-50'
                }`}
            >
                vs média adv.
            </button>
        </div>
    )
}
