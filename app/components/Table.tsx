import { Player } from "@/app/lib/definitions";
import PlayerLink from "./PlayerLink";
import { leagueTheme } from "./leagueTheme";

function rankStyle(index: number) {
    if (index === 0) {
        return {
            medal: '🥇',
            glow: 'shadow-[inset_4px_0_0_#fbbf24]',
            rowBg: 'bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent',
            linkSize: 'lg' as const,
        };
    }
    if (index === 1) {
        return {
            medal: '🥈',
            glow: 'shadow-[inset_4px_0_0_#94a3b8]',
            rowBg: 'bg-gradient-to-r from-slate-400/10 via-slate-400/5 to-transparent',
            linkSize: 'md' as const,
        };
    }
    if (index === 2) {
        return {
            medal: '🥉',
            glow: 'shadow-[inset_4px_0_0_#fb923c]',
            rowBg: 'bg-gradient-to-r from-orange-500/10 via-orange-500/5 to-transparent',
            linkSize: 'md' as const,
        };
    }
    return {
        medal: null,
        glow: '',
        rowBg: '',
        linkSize: 'sm' as const,
    };
}

export default function Table({ players, leagueSlug }: { players: Player[]; leagueSlug?: string }) {
    const theme = leagueTheme(leagueSlug ?? 'porto');

    return (
        <div className="mt-4 sm:mt-6 space-y-4">
            {/* Mobile: cards */}
            <div className="sm:hidden space-y-2">
                {players?.map((player, index) => {
                    const rs = rankStyle(index);
                    const winPct = player.wins && player.games ? (player.wins / player.games * 100).toFixed(0) : '0';
                    const isPodium = index < 3;
                    return (
                        <div
                            key={player.name}
                            className={`card p-4 ${rs.glow} ${isPodium ? rs.rowBg : ''}`}
                        >
                            <div className="flex items-center gap-3">
                                {isPodium ? (
                                    <span className="text-2xl shrink-0 w-10 text-center" aria-hidden>
                                        {rs.medal}
                                    </span>
                                ) : (
                                    <div className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg shrink-0 bg-white/5 text-muted">
                                        {index + 1}
                                    </div>
                                )}
                                <PlayerLink
                                    name={player.name}
                                    leagueSlug={leagueSlug}
                                    size={rs.linkSize}
                                    className="flex-1 min-w-0"
                                />
                                <div className="text-right shrink-0">
                                    <p
                                        className={`font-black tabular-nums leading-none ${isPodium ? 'text-3xl' : 'text-2xl'}`}
                                        style={{ color: theme.accent }}
                                    >
                                        {player.points}
                                    </p>
                                    <p className="text-[10px] uppercase tracking-wider text-muted mt-0.5">pts</p>
                                </div>
                            </div>
                            <p className="text-xs text-muted mt-2 pl-1">
                                {player.games} jogos · {winPct}% vitórias
                            </p>
                            <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-white/[0.06] text-center text-xs">
                                <div className="rounded-lg bg-emerald-500/10 py-1.5">
                                    <span className="block font-bold text-emerald-300">{player.wins}</span>
                                    <span className="text-muted">V</span>
                                </div>
                                <div className="rounded-lg bg-white/5 py-1.5">
                                    <span className="block font-bold">{player.draws}</span>
                                    <span className="text-muted">E</span>
                                </div>
                                <div className="rounded-lg bg-red-500/10 py-1.5">
                                    <span className="block font-bold text-red-300">{player.losses}</span>
                                    <span className="text-muted">D</span>
                                </div>
                                <div className="rounded-lg bg-cyan-500/10 py-1.5">
                                    <span className="block font-bold text-cyan-200">{player.goals_diff}</span>
                                    <span className="text-muted">DG</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Desktop: table */}
            <div className="hidden sm:block">
                <div className="data-table-wrap overflow-hidden">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th className="pl-6 py-3 w-16">#</th>
                                <th className="py-3 text-left">Jogador</th>
                                <th className="py-3 text-center">Pts</th>
                                <th className="py-3 text-center">J</th>
                                <th className="py-3 text-center text-emerald-400/80">V</th>
                                <th className="py-3 text-center text-red-400/80">D</th>
                                <th className="py-3 text-center">E</th>
                                <th className="py-3 text-center">DG</th>
                                <th className="pr-6 py-3 text-center">%V</th>
                            </tr>
                        </thead>
                        <tbody>
                            {players?.map((player, index) => {
                                const rs = rankStyle(index);
                                const isPodium = index < 3;
                                return (
                                    <tr key={player.name} className={`${rs.glow} ${rs.rowBg}`}>
                                        <td className={`pl-6 tabular-nums ${isPodium ? 'py-5' : 'py-3.5'}`}>
                                            <span className="inline-flex items-center gap-1.5 font-bold text-muted">
                                                {rs.medal ? (
                                                    <span className="text-xl">{rs.medal}</span>
                                                ) : (
                                                    <span>{index + 1}</span>
                                                )}
                                            </span>
                                        </td>
                                        <td className={`pr-4 min-w-[200px] ${isPodium ? 'py-5' : 'py-3.5'}`}>
                                            <PlayerLink
                                                name={player.name}
                                                leagueSlug={leagueSlug}
                                                size={rs.linkSize}
                                            />
                                        </td>
                                        <td className={`text-center ${isPodium ? 'py-5' : 'py-3.5'}`}>
                                            <span
                                                className={`inline-flex justify-center font-black tabular-nums px-2.5 py-1 rounded-lg ${isPodium ? 'text-lg min-w-[3rem]' : 'text-base min-w-[2.5rem]'}`}
                                                style={{ color: theme.accent, background: theme.accentMuted }}
                                            >
                                                {player.points}
                                            </span>
                                        </td>
                                        <td className={`text-center tabular-nums text-muted ${isPodium ? 'py-5' : 'py-3.5'}`}>{player.games}</td>
                                        <td className={`text-center tabular-nums font-semibold text-emerald-400/90 ${isPodium ? 'py-5' : 'py-3.5'}`}>{player.wins}</td>
                                        <td className={`text-center tabular-nums text-red-400/80 ${isPodium ? 'py-5' : 'py-3.5'}`}>{player.losses}</td>
                                        <td className={`text-center tabular-nums ${isPodium ? 'py-5' : 'py-3.5'}`}>{player.draws}</td>
                                        <td className={`text-center tabular-nums ${isPodium ? 'py-5' : 'py-3.5'}`}>{player.goals_diff}</td>
                                        <td className={`pr-6 text-center tabular-nums text-muted ${isPodium ? 'py-5' : 'py-3.5'}`}>
                                            {player.wins && player.games ? (player.wins / player.games * 100).toFixed(1) + '%' : '—'}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}