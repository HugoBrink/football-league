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
        <div className="text-right space-y-1.5">
            <EloModelSwitch value={mode} onChange={setMode} className="ml-auto" />
            <div className="text-2xl font-bold tabular-nums">{summary.elo}</div>
            <div className="text-xs text-gray-500">Elo Rating</div>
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
                <p className="text-sm text-gray-500">Sem jogos neste modelo.</p>
            ) : (
                <div className="rounded-lg border overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-2 py-1.5 text-left font-medium">#</th>
                                    <th className="px-2 py-1.5 text-left font-medium">Jogo</th>
                                    <th className="px-2 py-1.5 text-center font-medium">Res.</th>
                                    <th className="px-2 py-1.5 text-right font-medium">Antes</th>
                                    <th className="px-2 py-1.5 text-right font-medium">Δ</th>
                                    <th className="px-2 py-1.5 text-right font-medium">Depois</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {[...history].reverse().map((entry) => {
                                    const teamCaptain = entry.playerTeam === 'brancos' ? entry.captainBrancos : entry.captainPretos
                                    const oppCaptain = entry.playerTeam === 'brancos' ? entry.captainPretos : entry.captainBrancos
                                    const teamAvg = entry.playerTeam === 'brancos' ? entry.brancosAvgElo : entry.pretosAvgElo
                                    const oppAvg = entry.playerTeam === 'brancos' ? entry.pretosAvgElo : entry.brancosAvgElo
                                    const teamScore = entry.playerTeam === 'brancos' ? entry.brancosScore : entry.pretosScore
                                    const oppScore = entry.playerTeam === 'brancos' ? entry.pretosScore : entry.brancosScore

                                    return (
                                        <tr key={`${entry.gameId}-${mode}`} className="hover:bg-gray-50">
                                            <td className="px-2 py-1.5 text-gray-400">{entry.season}</td>
                                            <td className="px-2 py-1.5">
                                                <Link
                                                    href={`/dashboard/${leagueSlug}/games/${entry.gameId}`}
                                                    className="text-blue-600 hover:underline font-medium"
                                                >
                                                    #{entry.gameNumero}
                                                </Link>
                                                <span className="text-gray-400 ml-1">
                                                    {new Date(entry.date).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' })}
                                                </span>
                                                <div className="text-[10px] mt-0.5 leading-tight">
                                                    <span className={`font-bold text-gray-700 ${entry.result === 'win' ? 'underline' : ''}`}>
                                                        {teamCaptain ? `©${teamCaptain}` : entry.playerTeam === 'brancos' ? 'Brancos' : 'Pretos'}
                                                    </span>
                                                    <span className="text-gray-400 tabular-nums ml-0.5">({teamAvg})</span>
                                                    <span className="text-gray-400"> vs </span>
                                                    <span className={`text-gray-500 ${entry.result === 'loss' ? 'underline' : ''}`}>
                                                        {oppCaptain ? `©${oppCaptain}` : entry.playerTeam === 'brancos' ? 'Pretos' : 'Brancos'}
                                                    </span>
                                                    <span className="text-gray-400 tabular-nums ml-0.5">({oppAvg})</span>
                                                </div>
                                            </td>
                                            <td className="px-2 py-1.5 text-center">
                                                <span className={`font-bold ${
                                                    entry.result === 'win' ? 'text-green-600' :
                                                    entry.result === 'loss' ? 'text-red-500' : 'text-gray-500'
                                                }`}>
                                                    {teamScore}-{oppScore}
                                                </span>
                                            </td>
                                            <td className="px-2 py-1.5 text-right tabular-nums text-gray-500">{entry.eloBefore}</td>
                                            <td className={`px-2 py-1.5 text-right tabular-nums font-bold ${
                                                entry.delta > 0 ? 'text-green-600' : entry.delta < 0 ? 'text-red-500' : 'text-gray-500'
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
                <p className="text-[10px] text-gray-400 mt-2">
                    Δ por jogador vs média da equipa adversária.{' '}
                    <Link href={`/players/elo/experiment?league=${leagueSlug}`} className="text-blue-600 hover:underline">
                        Ver ranking experimental
                    </Link>
                </p>
            )}
        </div>
    )
}
