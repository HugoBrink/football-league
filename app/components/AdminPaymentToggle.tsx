'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { adminMarkPaid } from '@/app/lib/actions'
import PlayerLink from './PlayerLink'

export default function AdminPaymentToggle({ gameId, playerName, isPaid, leagueSlug }: {
    gameId: number;
    playerName: string;
    isPaid: boolean;
    leagueSlug?: string;
}) {
    const [isPending, startTransition] = useTransition()
    const router = useRouter()

    return (
        <div className={`flex items-center justify-between px-3 py-2 rounded-xl border transition-colors ${
            isPaid ? 'bg-emerald-500/10 border-emerald-500/25' : 'bg-white/[0.03] border-white/10'
        }`}>
            <span className="text-sm flex items-center gap-1 min-w-0">
                {isPaid && <span className="shrink-0">💰</span>}
                <PlayerLink name={playerName} leagueSlug={leagueSlug} size="xs" />
            </span>
            <button
                onClick={() => {
                    startTransition(async () => {
                        await adminMarkPaid(gameId, playerName)
                        router.refresh()
                    })
                }}
                disabled={isPending}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 shrink-0 ${
                    isPaid
                        ? 'bg-red-500/15 text-red-300 hover:bg-red-500/25 border border-red-500/20'
                        : 'btn-primary text-xs py-1 px-3'
                }`}
            >
                {isPending ? '…' : isPaid ? 'Remover' : 'Marcar pago'}
            </button>
        </div>
    )
}