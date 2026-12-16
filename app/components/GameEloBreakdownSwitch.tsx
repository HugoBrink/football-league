'use client'

import { useState } from 'react'
import type { GameEloSnapshot } from '@/app/lib/data'
import EloModelSwitch from './EloModelSwitch'
import GameEloBreakdown from './GameEloBreakdown'

type Props = {
    teamSnapshot: GameEloSnapshot
    opponentSnapshot: GameEloSnapshot
    voterSet?: Set<string>
    paidSet?: Set<string>
    paidFeeLabel?: string
    leagueSlug: string
}

export default function GameEloBreakdownSwitch({
    teamSnapshot,
    opponentSnapshot,
    voterSet,
    paidSet,
    paidFeeLabel,
    leagueSlug,
}: Props) {
    const [mode, setMode] = useState<'team' | 'opponentAvg'>('team')
    const snapshot = mode === 'team' ? teamSnapshot : opponentSnapshot

    return (
        <div className="w-full space-y-3">
            <div className="flex justify-center">
                <EloModelSwitch value={mode} onChange={setMode} />
            </div>
            <GameEloBreakdown
                snapshot={snapshot}
                voterSet={voterSet}
                paidSet={paidSet}
                paidFeeLabel={paidFeeLabel}
                mode={mode}
                leagueSlug={leagueSlug}
            />
        </div>
    )
}
