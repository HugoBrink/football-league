'use client'

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import type { EloComputeMode, EloEntry, PlayerEloGameEntry } from '@/app/lib/data'
import EloModelSwitch from '@/app/components/EloModelSwitch'

type Summary = Pick<EloEntry, 'elo' | 'peak'>

type ContextValue = {
    mode: EloComputeMode
    setMode: (mode: EloComputeMode) => void
    summary: Summary | undefined
}

const PlayerEloModeContext = createContext<ContextValue | null>(null)

function usePlayerEloMode() {
    const ctx = useContext(PlayerEloModeContext)
    if (!ctx) throw new Error('PlayerElo components must be used within PlayerEloProvider')
    return ctx
}

type ProviderProps = {
    children: ReactNode
    classicSummary: Summary | undefined
    experimentalSummary: Summary | undefined
}

export function PlayerEloProvider({ children, classicSummary, experimentalSummary }: ProviderProps) {
    const [mode, setMode] = useState<EloComputeMode>('team')
    const summary = mode === 'team' ? classicSummary : experimentalSummary
    const value = useMemo(
        () => ({ mode, setMode, summary }),
        [mode, summary],
    )

    return (
        <PlayerEloModeContext.Provider value={value}>
            {children}
        </PlayerEloModeContext.Provider>
    )
}

export function PlayerEloHeaderBadge() {
    const { summary, mode, setMode } = usePlayerEloMode()
    if (!summary) return null

    return (
        <div className="space-y-2 sm:text-right">
            <EloModelSwitch value={mode} onChange={setMode} className="sm:ml-auto" />
            <div className="text-2xl font-bold tabular-nums">{summary.elo}</div>
            <div className="text-xs text-muted">Elo Rating</div>
        </div>
    )
}

export function PlayerEloPeakStat() {
    const { summary } = usePlayerEloMode()
    return <>{summary ? summary.peak : '-'}</>
}

type HistoryProps = {
    classicHistory: PlayerEloGameEntry[]
    experimentalHistory: PlayerEloGameEntry[]
    leagueSlug: string
}

export function PlayerEloHistorySection({ classicHistory, experimentalHistory, leagueSlug }: HistoryProps) {
    const { mode } = usePlayerEloMode()
    const history = mode === 'team' ? classicHistory : experimentalHistory

    if (classicHistory.length === 0 && experimentalHistory.length === 0) return null

    return (
        <div>
            <h2 className="font-semibold text-sm mb-2">Histórico Elo</h2>
            {history.length === 0 ? (
                <p className="text-sm text-muted">Sem jogos neste modelo.</p>
            ) : (
                <div className="data-table-wrap overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="inner-table">
                            <thead>
                                <tr>
                                    <th className="px-2 py-2 text-left font-medium uppercase tracking-wide text-[10px]">#</th>
                                    <th className="px-2 py-2 text-left font-medium uppercase tracking-wide text-[10px]">Jogo</th>
                                    <th className="px-2 py-2 text-center font-medium uppercase tracking-wide text-[10px]">Res.</th>
                                    <th className="px-2 py-2 text-right font-medium uppercase tracking-wide text-[10px]">Antes</th>
                                    <th className="px-2 py-2 text-right font-medium uppercase tracking-wide text-[10px]">Δ</th>
                                    <th className="px-2 py-2 text-right font-medium uppercase tracking-wide text-[10px]">Depois</th>
                                </tr>
                            </thead>
                            <tbody>
                                {[...history].reverse().map((entry) => {
                                    const teamCaptain = entry.playerTeam === 'brancos' ? entry.captainBrancos : entry.captainPretos
                                    const oppCaptain = entry.playerTeam === 'brancos' ? entry.captainPretos : entry.captainBrancos
                                    const teamAvg = entry.playerTeam === 'brancos' ? entry.brancosAvgElo : entry.pretosAvgElo
                                    const oppAvg = entry.playerTeam === 'brancos' ? entry.pretosAvgElo : entry.brancosAvgElo
                                    const teamScore = entry.playerTeam === 'brancos' ? entry.brancosScore : entry.pretosScore
                                    const oppScore = entry.playerTeam === 'brancos' ? entry.pretosScore : entry.brancosScore

                                    return (
                                        <tr key={`${entry.gameId}-${mode}`}>
                                            <td className="px-2 py-1.5 text-muted">{entry.season}</td>
                                            <td className="px-2 py-1.5">
                                                <Link
                                                    href={`/dashboard/${leagueSlug}/games/${entry.gameId}`}
                                                    className="text-accent hover:underline font-medium"
                                                >
                                                    #{entry.gameNumero}
                                                </Link>
                                                <span className="text-muted ml-1">
                                                    {new Date(entry.date).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' })}
                                                </span>
                                                <div className="text-[10px] mt-0.5 leading-tight text-muted">
                                                    <span className={`font-bold text-[var(--foreground)] ${entry.result === 'win' ? 'underline' : ''}`}>
                                                        {teamCaptain ? `©${teamCaptain}` : entry.playerTeam === 'brancos' ? 'Brancos' : 'Pretos'}
                                                    </span>
                                                    <span className="tabular-nums ml-0.5">({teamAvg})</span>
                                                    <span> vs </span>
                                                    <span className={`${entry.result === 'loss' ? 'underline font-bold text-[var(--foreground)]' : ''}`}>
                                                        {oppCaptain ? `©${oppCaptain}` : entry.playerTeam === 'brancos' ? 'Pretos' : 'Brancos'}
                                                    </span>
                                                    <span className="tabular-nums ml-0.5">({oppAvg})</span>
                                                </div>
                                            </td>
                                            <td className="px-2 py-1.5 text-center">
                                                <span className={`font-bold ${
                                                    entry.result === 'win' ? 'text-emerald-400' :
                                                    entry.result === 'loss' ? 'text-red-400' : 'text-muted'
                                                }`}>
                                                    {teamScore}-{oppScore}
                                                </span>
                                            </td>
                                            <td className="px-2 py-1.5 text-right tabular-nums text-muted">{entry.eloBefore}</td>
                                            <td className={`px-2 py-1.5 text-right tabular-nums font-bold ${
                                                entry.delta > 0 ? 'text-emerald-400' : entry.delta < 0 ? 'text-red-400' : 'text-muted'
                                            }`}>
                                                {entry.delta > 0 ? '+' : ''}{entry.delta}
                                            </td>
                                            <td className="px-2 py-1.5 text-right tabular-nums font-bold">{entry.eloAfter}</td>
                                        </tr>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
            {mode === 'opponentAvg' && (
                <p className="text-[10px] text-muted mt-2">
                    Δ por jogador vs média da equipa adversária.{' '}
                    <Link href={`/players/elo/experiment?league=${leagueSlug}`} className="text-accent hover:underline">
                        Ver ranking experimental
                    </Link>
                </p>
            )}
        </div>
    )
}
