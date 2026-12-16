'use client'

import PlayerLink from './PlayerLink'
import {
    gameTeamColumn,
    gameTeamHeader,
    gameTeamList,
    gameTeamPair,
    gameTeamRow,
    gameTeamPlayerLink,
} from './gameTeamLayout'

type PlayerEloSnapshot = {
    name: string
    eloBefore: number
    eloAfter: number
    delta: number
    isCaptain: boolean
}

type GameEloSnapshot = {
    brancos: PlayerEloSnapshot[]
    pretos: PlayerEloSnapshot[]
    brancosAvgBefore: number
    pretosAvgBefore: number
    brancosAvgAfter: number
    pretosAvgAfter: number
}

type EloBreakdownMode = 'team' | 'opponentAvg'

function DeltaBadge({ delta }: { delta: number }) {
    if (delta === 0) return <span className="text-muted text-xs font-mono">±0</span>
    const isPositive = delta > 0
    return (
        <span className={`text-xs font-mono font-semibold ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
            {isPositive ? '+' : ''}{delta}
        </span>
    )
}

function TeamColumn({ label, players, avgBefore, avgAfter, labelColor, voterSet, paidSet, paidFeeLabel, mode, leagueSlug }: {
    label: string
    players: PlayerEloSnapshot[]
    avgBefore: number
    avgAfter: number
    labelColor: string
    voterSet?: Set<string>
    paidSet?: Set<string>
    paidFeeLabel?: string
    mode: EloBreakdownMode
    leagueSlug: string
}) {
    const avgDelta = avgAfter - avgBefore
    const allSameDelta = players.length > 0 && players.every(p => p.delta === players[0].delta)

    return (
        <div className={gameTeamColumn}>
            <div className={`${gameTeamHeader} ${labelColor}`}>
                <div className="font-bold text-sm">{label}</div>
                <div className="mt-1 flex items-center justify-center gap-2 text-xs">
                    <span className="text-muted">Média equipa:</span>
                    <span className="font-semibold">{avgBefore}</span>
                    <span className="text-white/30">→</span>
                    <span className="font-semibold">{avgAfter}</span>
                    {(mode === 'team' || allSameDelta) && <DeltaBadge delta={avgDelta} />}
                </div>
            </div>

            <div className={gameTeamList}>
                {players.map(p => (
                    <div key={p.name} className={gameTeamRow}>
                        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
                            <PlayerLink
                                name={p.name}
                                leagueSlug={leagueSlug}
                                size="xs"
                                photoEmphasis="compact"
                                className={gameTeamPlayerLink}
                            />
                            {p.isCaptain && <span className="text-xs text-amber-400/90" title="Capitão">©</span>}
                            {voterSet?.has(p.name) && <span className="text-xs" title="Votou">🗳️</span>}
                            {paidSet?.has(p.name) && (
                                <span className="text-xs" title={paidFeeLabel ? `Pagou ${paidFeeLabel}` : 'Pagou'}>💰</span>
                            )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted tabular-nums shrink-0">
                            <span>{p.eloBefore}</span>
                            <span className="text-white/20">→</span>
                            <span className="font-medium text-foreground">{p.eloAfter}</span>
                        </div>
                        <div className="w-10 text-right shrink-0">
                            <DeltaBadge delta={p.delta} />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    )
}

export default function GameEloBreakdown({
    snapshot,
    voterSet,
    paidSet,
    paidFeeLabel,
    mode = 'team',
    leagueSlug,
}: {
    snapshot: GameEloSnapshot
    voterSet?: Set<string>
    paidSet?: Set<string>
    paidFeeLabel?: string
    mode?: EloBreakdownMode
    leagueSlug: string
}) {
    const eloDiff = snapshot.brancosAvgBefore - snapshot.pretosAvgBefore
    const favoriteLabel = eloDiff > 5
        ? 'Brancos favoritos'
        : eloDiff < -5
            ? 'Pretos favoritos'
            : 'Equipas equilibradas'

    return (
        <div className="w-full max-w-2xl mx-auto space-y-3">
            <div className="text-center">
                <h3 className="font-semibold text-sm">Elo Breakdown</h3>
                <p className="text-xs text-muted">
                    {favoriteLabel} ({Math.abs(eloDiff)} pts diferença)
                </p>
            </div>
            <div className={gameTeamPair}>
                <TeamColumn
                    label="Brancos"
                    players={snapshot.brancos}
                    avgBefore={snapshot.brancosAvgBefore}
                    avgAfter={snapshot.brancosAvgAfter}
                    labelColor="team-brancos rounded-t-xl"
                    voterSet={voterSet}
                    paidSet={paidSet}
                    paidFeeLabel={paidFeeLabel}
                    mode={mode}
                    leagueSlug={leagueSlug}
                />
                <TeamColumn
                    label="Pretos"
                    players={snapshot.pretos}
                    avgBefore={snapshot.pretosAvgBefore}
                    avgAfter={snapshot.pretosAvgAfter}
                    labelColor="team-pretos rounded-t-xl"
                    voterSet={voterSet}
                    paidSet={paidSet}
                    paidFeeLabel={paidFeeLabel}
                    mode={mode}
                    leagueSlug={leagueSlug}
                />
            </div>
            <p className="text-[10px] text-muted text-center">
                {mode === 'team'
                    ? 'Todos na equipa ganham/perdem o mesmo Δ (Elo de equipa). K=32.'
                    : 'Δ individual vs média da equipa adversária. K=32.'}
            </p>
        </div>
    )
}