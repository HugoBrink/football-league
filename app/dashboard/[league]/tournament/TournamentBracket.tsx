'use client'

import { TournamentMatch, getRoundName } from '@/app/lib/tournament'
import { forceMatchResult } from '@/app/lib/actions'
import { Trophy, LayoutGrid, GitBranch, Gavel } from 'lucide-react'
import { useState, useTransition } from 'react'
import PlayerLink from '@/app/components/PlayerLink'

type SimplePlayer = { id: string; name: string };

type Props = {
    leagueSlug: string
    matches: TournamentMatch[]
    players: SimplePlayer[]
    onCreateBracket: (playerIds: string[], cupName: string) => Promise<void>
    isAdmin?: boolean
    showCreateForm?: boolean
    defaultCupName?: string
}

export default function TournamentBracket({
    leagueSlug,
    matches,
    players,
    onCreateBracket,
    isAdmin,
    showCreateForm,
    defaultCupName = 'Taça',
}: Props) {
    const [isCreating, setIsCreating] = useState(false);
    const [selectedPlayers, setSelectedPlayers] = useState<Set<string>>(new Set());
    const [cupName, setCupName] = useState(defaultCupName);
    const [view, setView] = useState<'bracket' | 'list'>('bracket');

    const getPlayerName = (id: bigint | null) => {
        if (!id) return 'TBD';
        return players.find(p => p.id === String(id))?.name ?? '?';
    };

    const togglePlayer = (id: string) => {
        const s = new Set(selectedPlayers);
        if (s.has(id)) s.delete(id); else s.add(id);
        setSelectedPlayers(s);
    };

    const handleCreateBracket = async () => {
        if (selectedPlayers.size < 4) { alert('Seleciona pelo menos 4 jogadores'); return; }
        if (!cupName.trim()) { alert('Indica o nome da taça'); return; }
        setIsCreating(true);
        try {
            await onCreateBracket(Array.from(selectedPlayers), cupName.trim());
        } finally { setIsCreating(false); }
    };

    if (matches.length === 0) {
        if (!isAdmin || !showCreateForm) {
            return (
                <div className="card p-6 text-center">
                    <p className="text-muted">🏆 Torneio ainda não foi sorteado.</p>
                </div>
            );
        }
        return (
            <div className="space-y-4">
                <div className="card p-4 space-y-3">
                    <h3 className="font-medium">Nova taça</h3>
                    <label className="block text-sm text-muted">
                        Nome da taça
                        <input
                            type="text"
                            value={cupName}
                            onChange={e => setCupName(e.target.value)}
                            className="mt-1 w-full input-field"
                            placeholder="ex: Taça de Inverno"
                        />
                    </label>
                </div>
                <div className="card p-4">
                    <h3 className="font-medium mb-4">Selecionar Participantes</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {players.map(player => (
                            <label key={player.id} className="flex items-center space-x-2 cursor-pointer">
                                <input type="checkbox" checked={selectedPlayers.has(player.id)} onChange={() => togglePlayer(player.id)} className="rounded" />
                                <span>{player.name}</span>
                            </label>
                        ))}
                    </div>
                </div>
                <button
                    onClick={handleCreateBracket}
                    disabled={isCreating || selectedPlayers.size < 4}
                    className="btn-primary disabled:opacity-40"
                >
                    {isCreating ? 'Sorteando...' : `Sortear — ${cupName || 'Taça'} (${selectedPlayers.size} jogadores)`}
                </button>
            </div>
        );
    }

    // Calculate totalRounds from round-1 match count (includes BYE slots)
    const r1Matches = matches.filter(m => m.round === 1);
    const totalSlots = r1Matches.length * 2;
    const totalRounds = Math.max(Math.ceil(Math.log2(totalSlots)), Math.max(...matches.map(m => m.round)));

    // Organize matches by round
    const roundMatches: (TournamentMatch | null)[][] = Array.from({ length: totalRounds }, () => []);
    for (const m of matches) {
        while (roundMatches[m.round - 1].length < m.position) roundMatches[m.round - 1].push(null);
        roundMatches[m.round - 1][m.position - 1] = m;
    }

    // Fill empty slots per round based on expected count
    for (let r = 0; r < totalRounds; r++) {
        const expectedCount = Math.pow(2, totalRounds - 1 - r);
        while (roundMatches[r].length < expectedCount) roundMatches[r].push(null);
    }

    return (
        <div className="space-y-4">
            {/* View toggle */}
            <div className="segmented-control w-fit">
                <button
                    onClick={() => setView('bracket')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors
                        ${view === 'bracket' ? 'bg-white/10 text-white shadow-sm' : 'text-muted hover:text-[var(--foreground)]'}`}
                >
                    <GitBranch className="w-4 h-4" />
                    Bracket
                </button>
                <button
                    onClick={() => setView('list')}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors
                        ${view === 'list' ? 'bg-white/10 text-white shadow-sm' : 'text-muted hover:text-[var(--foreground)]'}`}
                >
                    <LayoutGrid className="w-4 h-4" />
                    Lista
                </button>
            </div>

            {view === 'bracket'
                ? <BracketView rounds={roundMatches} totalRounds={totalRounds} getPlayerName={getPlayerName} isAdmin={isAdmin} leagueSlug={leagueSlug} />
                : <ListView rounds={roundMatches} totalRounds={totalRounds} getPlayerName={getPlayerName} isAdmin={isAdmin} leagueSlug={leagueSlug} />
            }
        </div>
    );
}

/* ─────────────── Bracket View ─────────────── */

type ViewProps = {
    rounds: (TournamentMatch | null)[][];
    totalRounds: number;
    getPlayerName: (id: bigint | null) => string;
    isAdmin?: boolean;
    leagueSlug: string;
};

const MATCH_H = 76;
const GAP_R0 = 12;

function BracketView({ rounds, totalRounds, getPlayerName, isAdmin, leagueSlug }: ViewProps) {
    const slot = (r: number) => (MATCH_H + GAP_R0) * Math.pow(2, r);

    return (
        <div className="overflow-x-auto pb-4">
            <div className="flex items-start min-w-fit">
                {rounds.map((roundMatchList, roundIdx) => {
                    const roundNumber = roundIdx + 1;
                    const isLast = roundNumber === totalRounds;
                    const s = slot(roundIdx);
                    const topPad = (s - MATCH_H) / 2;
                    const gap = s - MATCH_H;

                    return (
                        <div key={roundIdx} className="flex flex-col shrink-0">
                            <h3 className="font-semibold text-center text-sm text-muted mb-3 px-2 whitespace-nowrap">
                                {getRoundName(roundNumber, totalRounds)}
                            </h3>
                            <div className="flex flex-col" style={{ gap: `${gap}px`, paddingTop: `${topPad}px` }}>
                                {roundMatchList.map((match, idx) => (
                                    <div key={idx} className="flex items-center" style={{ height: `${MATCH_H}px` }}>
                                        {roundIdx > 0 && <Connector type="in" />}

                                        <MatchCard
                                            match={match}
                                            getPlayerName={getPlayerName}
                                            isFinal={isLast}
                                            isAdmin={isAdmin}
                                            leagueSlug={leagueSlug}
                                        />

                                        {!isLast && <Connector type="out" position={idx} slotHeight={s} />}
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function Connector({ type, position, slotHeight }: { type: 'in' | 'out'; position?: number; slotHeight?: number }) {
    if (type === 'in') {
        return (
            <div className="w-6 flex items-center shrink-0">
                <div className="w-full border-t-2 border-white/20" />
            </div>
        );
    }

    const isTop = (position ?? 0) % 2 === 0;
    const halfSlot = (slotHeight ?? MATCH_H) / 2;

    return (
        <div className="relative w-6 shrink-0" style={{ height: `${MATCH_H}px` }}>
            {/* Horizontal from card */}
            <div className="absolute left-0 top-1/2 border-t-2 border-white/20" style={{ width: '12px' }} />
            {/* Vertical to merge point */}
            <div
                className="absolute border-r-2 border-white/20"
                style={{
                    left: '12px',
                    ...(isTop
                        ? { top: '50%', height: `${halfSlot}px` }
                        : { bottom: '50%', height: `${halfSlot}px` }
                    ),
                }}
            />
            {/* Horizontal out to next round */}
            <div
                className="absolute border-t-2 border-white/20"
                style={{
                    left: '12px',
                    width: '12px',
                    top: isTop ? `calc(50% + ${halfSlot}px)` : `calc(50% - ${halfSlot}px)`,
                }}
            />
        </div>
    );
}

function MatchCard({ match, getPlayerName, isFinal, isAdmin, leagueSlug }: {
    match: TournamentMatch | null;
    getPlayerName: (id: bigint | null) => string;
    isFinal: boolean;
    isAdmin?: boolean;
    leagueSlug: string;
}) {
    const [showActions, setShowActions] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [reason, setReason] = useState('');

    if (!match) {
        return (
            <div className="w-44 border-2 border-dashed border-white/15 rounded-md bg-white/[0.02]" style={{ height: `${MATCH_H}px` }}>
                <div className="flex items-center justify-center h-full text-xs text-muted">A aguardar</div>
            </div>
        );
    }

    const winner = match.winner_id;
    const isBye = match.walkover && match.walkover_reason === 'BYE';
    const canForce = isAdmin && !winner && match.opponent_id;
    const p1Name = getPlayerName(match.player_id);
    const p2Name = match.opponent_id ? getPlayerName(match.opponent_id) : 'BYE';

    if (isBye) {
        return (
            <div className="w-44 rounded-md overflow-hidden shadow-sm border border-white/10 bg-[var(--surface)]" style={{ height: `${MATCH_H}px` }}>
                <div className="flex items-center justify-between px-2 flex-1 h-1/2">
                    <PlayerLink name={p1Name} leagueSlug={leagueSlug} size="xs" showAvatar={false} className="text-xs" />
                    <span className="text-[10px] text-green-600">→</span>
                </div>
                <div className="border-t border-white/[0.06]" />
                <div className="flex items-center px-2 flex-1 h-1/4">
                    <span className="text-[10px] text-muted italic">BYE — passa direto</span>
                </div>
            </div>
        );
    }

    const handleForce = (winnerId: bigint) => {
        const loserName = winnerId === match.player_id ? p2Name : p1Name;
        const winnerName = winnerId === match.player_id ? p1Name : p2Name;
        if (!confirm(`Forcar ${winnerName} como vencedor?\n${loserName} sera eliminado.\n\nRazao: ${reason || 'Sem razao'}`)) return;
        startTransition(async () => {
            await forceMatchResult(match.id, winnerId, reason || 'Decisao admin');
            setShowActions(false);
            setReason('');
        });
    };

    return (
        <div className="relative">
            <div
            className={`w-44 rounded-md overflow-hidden shadow-sm border flex flex-col bg-[var(--surface-elevated)] ${isFinal ? 'border-yellow-500/60 ring-2 ring-yellow-500/20' : 'border-white/10'}`}
            style={{ height: `${MATCH_H}px` }}
                onClick={() => canForce && setShowActions(!showActions)}
            >
                <div className={`flex items-center justify-between px-2 flex-1 ${
                    winner === match.player_id ? 'bg-emerald-500/15' : 'bg-transparent'
                }`}>
                    <span className={`text-xs truncate ${
                        winner === match.player_id ? 'font-bold text-emerald-300' :
                        winner && winner !== match.player_id ? 'text-muted line-through' : ''
                    }`}>
                        <PlayerLink name={p1Name} leagueSlug={leagueSlug} size="xs" showAvatar={false} className="text-xs min-w-0 truncate" />
                    </span>
                    {winner === match.player_id && <Trophy className="w-3 h-3 text-yellow-500 shrink-0" />}
                </div>
                <div className="border-t border-white/[0.06]" />
                <div className={`flex items-center justify-between px-2 flex-1 ${
                    winner === match.opponent_id ? 'bg-emerald-500/15' : 'bg-transparent'
                }`}>
                    <span className={`text-xs truncate ${
                        !match.opponent_id ? 'text-muted italic' :
                        winner === match.opponent_id ? 'font-bold text-emerald-300' :
                        winner && winner !== match.opponent_id ? 'text-muted line-through' : ''
                    }`}>
                        <PlayerLink name={p2Name} leagueSlug={leagueSlug} size="xs" showAvatar={false} className="text-xs min-w-0 truncate" />
                    </span>
                    {winner === match.opponent_id && <Trophy className="w-3 h-3 text-yellow-500 shrink-0" />}
                </div>
                {/* Status bar */}
                <div className={`px-2 py-0.5 text-[10px] border-t border-white/[0.06] flex justify-between items-center ${isFinal ? 'bg-yellow-500/10 text-yellow-300/90' : 'bg-white/[0.03] text-muted'}`}>
                    <span>
                        {match.walkover ? `W.O.${match.walkover_reason ? ` (${match.walkover_reason})` : ''}` : match.game_id ? `Jogo #${match.game_id}` : 'Aguardando'}
                        {isFinal && winner ? ' 🏆' : ''}
                    </span>
                    {canForce && <Gavel className="w-3 h-3 text-muted" />}
                </div>
            </div>

            {/* Admin force panel */}
            {showActions && canForce && (
                <div className="absolute z-30 top-full left-0 mt-1 w-56 card p-3 space-y-2 shadow-xl">
                    <p className="text-xs font-semibold flex items-center gap-1">
                        <Gavel className="w-3 h-3" /> Forcar Resultado
                    </p>
                    <input
                        type="text"
                        placeholder="Razao (opcional)"
                        value={reason}
                        onChange={e => setReason(e.target.value)}
                        className="w-full text-xs input-field py-1.5"
                        onClick={e => e.stopPropagation()}
                    />
                    <div className="flex flex-col gap-1.5">
                        <button
                            onClick={e => { e.stopPropagation(); handleForce(match.player_id); }}
                            disabled={isPending}
                            className="w-full text-left px-2 py-1.5 text-xs rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-medium disabled:opacity-50 transition-colors"
                        >
                            ✓ {p1Name} avanca
                        </button>
                        {match.opponent_id && (
                            <button
                                onClick={e => { e.stopPropagation(); handleForce(match.opponent_id!); }}
                                disabled={isPending}
                                className="w-full text-left px-2 py-1.5 text-xs rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-medium disabled:opacity-50 transition-colors"
                            >
                                ✓ {p2Name} avanca
                            </button>
                        )}
                    </div>
                    <button
                        onClick={e => { e.stopPropagation(); setShowActions(false); }}
                        className="w-full text-xs text-muted hover:text-[var(--foreground)] py-1"
                    >
                        Cancelar
                    </button>
                </div>
            )}
        </div>
    );
}

/* ─────────────── List View ─────────────── */

function ListView({ rounds, totalRounds, getPlayerName, isAdmin, leagueSlug }: ViewProps) {
    return (
        <div className="space-y-6">
            {rounds.map((roundMatchList, roundIdx) => {
                const roundNumber = roundIdx + 1;
                const filledMatches = roundMatchList.filter(Boolean) as TournamentMatch[];
                if (filledMatches.length === 0) return null;

                return (
                    <div key={roundIdx}>
                        <h3 className="font-semibold mb-3 text-lg">
                            {getRoundName(roundNumber, totalRounds)}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {filledMatches.map(match => (
                                <ListMatchCard key={match.id} match={match} getPlayerName={getPlayerName} isAdmin={isAdmin} leagueSlug={leagueSlug} />
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function ListMatchCard({ match, getPlayerName, isAdmin, leagueSlug }: { match: TournamentMatch; getPlayerName: (id: bigint | null) => string; isAdmin?: boolean; leagueSlug: string }) {
    const [showActions, setShowActions] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [reason, setReason] = useState('');

    const isBye = match.walkover && match.walkover_reason === 'BYE';
    if (isBye) {
        return (
            <div className="card overflow-hidden">
                <div className="px-3 py-1.5 bg-white/[0.04] border-b border-white/[0.06] text-xs text-muted">BYE</div>
                <div className="px-3 py-2.5 flex items-center justify-between">
                    <PlayerLink name={getPlayerName(match.player_id)} leagueSlug={leagueSlug} size="xs" />
                    <span className="text-xs text-green-600">Passa direto →</span>
                </div>
            </div>
        );
    }

    const winner = match.winner_id;
    const p1Name = getPlayerName(match.player_id);
    const p2Name = match.opponent_id ? getPlayerName(match.opponent_id) : 'BYE';
    const p1Won = winner === match.player_id;
    const p2Won = winner === match.opponent_id;
    const canForce = isAdmin && !winner && match.opponent_id;

    const handleForce = (winnerId: bigint) => {
        const winnerName = winnerId === match.player_id ? p1Name : p2Name;
        const loserName = winnerId === match.player_id ? p2Name : p1Name;
        if (!confirm(`Forcar ${winnerName} como vencedor?\n${loserName} sera eliminado.\n\nRazao: ${reason || 'Sem razao'}`)) return;
        startTransition(async () => {
            await forceMatchResult(match.id, winnerId, reason || 'Decisao admin');
            setShowActions(false);
            setReason('');
        });
    };

    return (
        <div className="card overflow-hidden">
            <div className="px-3 py-1.5 bg-white/[0.03] border-b border-white/[0.06] text-xs text-muted flex justify-between items-center">
                <span>
                    {match.walkover ? `W.O.${match.walkover_reason ? ` — ${match.walkover_reason}` : ''}` : match.game_id ? `Jogo #${match.game_id}` : 'Aguardando Jogo'}
                </span>
                <div className="flex items-center gap-2">
                    {(p1Won || p2Won) && <span className="text-green-600 font-medium">Concluido</span>}
                    {canForce && (
                        <button onClick={() => setShowActions(!showActions)} className="text-muted hover:text-[var(--foreground)] transition-colors" title="Forcar resultado">
                            <Gavel className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>
            <div className="divide-y divide-white/[0.06]">
                <div className={`flex items-center justify-between px-3 py-2.5 ${p1Won ? 'bg-emerald-500/10' : ''}`}>
                    <PlayerLink name={p1Name} leagueSlug={leagueSlug} size="xs" className={p2Won ? 'opacity-50 line-through' : ''} />
                    {p1Won && <Trophy className="w-4 h-4 text-yellow-500" />}
                </div>
                <div className={`flex items-center justify-between px-3 py-2.5 ${p2Won ? 'bg-emerald-500/10' : ''}`}>
                    <PlayerLink name={p2Name} leagueSlug={leagueSlug} size="xs" className={p1Won && p2Name !== 'BYE' ? 'opacity-50 line-through' : ''} />
                    {p2Won && <Trophy className="w-4 h-4 text-yellow-500" />}
                </div>
            </div>

            {/* Force result panel */}
            {showActions && canForce && (
                <div className="border-t border-white/[0.06] p-3 bg-amber-500/10 space-y-2">
                    <p className="text-xs font-semibold flex items-center gap-1">
                        <Gavel className="w-3 h-3" /> Forcar Resultado
                    </p>
                    <input
                        type="text"
                        placeholder="Razao: desistencia, lesao, etc."
                        value={reason}
                        onChange={e => setReason(e.target.value)}
                        className="w-full text-sm input-field py-1.5"
                    />
                    <div className="flex gap-2">
                        <button
                            onClick={() => handleForce(match.player_id)}
                            disabled={isPending}
                            className="flex-1 px-2 py-1.5 text-xs rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-medium disabled:opacity-50 transition-colors"
                        >
                            ✓ {p1Name}
                        </button>
                        {match.opponent_id && (
                            <button
                                onClick={() => handleForce(match.opponent_id!)}
                                disabled={isPending}
                                className="flex-1 px-2 py-1.5 text-xs rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 font-medium disabled:opacity-50 transition-colors"
                            >
                                ✓ {p2Name}
                            </button>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
