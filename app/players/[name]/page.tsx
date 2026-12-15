import {
    fetchPlayerAllSeasons,
    fetchPlayerMVPStats,
    fetchPlayerPhotoUrl,
    fetchPlayerEmail,
    getAllLeagues,
    computeEloRatings,
    computeEloRatingsVsOpponentAvg,
    computePlayerEloHistory,
} from "@/app/lib/data";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import RenamePlayerForm from "./RenamePlayerForm";
import PlayerPhotoForm from "./PlayerPhotoForm";
import PlayerEmailForm from "./PlayerEmailForm";
import { isAdmin, canManagePlayerProfile, sessionEmail } from "@/app/lib/authz";
import PlayerAvatar from "@/app/components/PlayerAvatar";
import {
    PlayerEloProvider,
    PlayerEloHeaderBadge,
    PlayerEloPeakStat,
    PlayerEloHistorySection,
} from "./PlayerEloProvider";

export const dynamic = 'force-dynamic';

export default async function PlayerProfilePage({ params, searchParams }: {
    params: Promise<{ name: string }>;
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const { name: encodedName } = await params;
    const playerName = decodeURIComponent(encodedName);
    const sp = await searchParams;
    const leagueParam = Array.isArray(sp?.league) ? sp?.league[0] : sp?.league;

    const leagues = await getAllLeagues();
    const league = leagueParam
        ? leagues.find(l => l.slug === leagueParam)
        : leagues[0];

    if (!league) notFound();

    const [seasonRows, session, mvpStats, photoUrl, playerEmail, eloClassic, eloExperimental, eloHistoryClassic, eloHistoryExperimental] = await Promise.all([
        fetchPlayerAllSeasons(playerName, league.id),
        auth(),
        fetchPlayerMVPStats(playerName, league.id),
        fetchPlayerPhotoUrl(playerName, league.id),
        fetchPlayerEmail(playerName, league.id),
        computeEloRatings(league.id),
        computeEloRatingsVsOpponentAvg(league.id),
        computePlayerEloHistory(playerName, league.id, 'team'),
        computePlayerEloHistory(playerName, league.id, 'opponentAvg'),
    ]);

    if (seasonRows.length === 0) notFound();

    const playerEloClassic = eloClassic.find(e => e.name === playerName);
    const playerEloExperimental = eloExperimental.find(e => e.name === playerName);
    const hasElo = playerEloClassic || playerEloExperimental;

    // Aggregate stats across all seasons
    const totals = seasonRows.reduce(
        (acc, p) => ({
            games: acc.games + (p.games ?? 0),
            wins: acc.wins + (p.wins ?? 0),
            losses: acc.losses + (p.losses ?? 0),
            draws: acc.draws + (p.draws ?? 0),
            points: acc.points + (p.points ?? 0),
            goalsDiff: acc.goalsDiff + (p.goals_diff ?? 0),
        }),
        { games: 0, wins: 0, losses: 0, draws: 0, points: 0, goalsDiff: 0 }
    );

    const winRate = totals.games > 0 ? (totals.wins / totals.games * 100).toFixed(0) : '0';
    const admin = isAdmin(session);
    const canEditProfile = canManagePlayerProfile(session, league.id, playerName);
    const isOwner =
        canEditProfile &&
        !admin &&
        playerEmail &&
        sessionEmail(session) === playerEmail.toLowerCase();

    return (
        <PlayerEloProvider
            classicSummary={playerEloClassic ? { elo: playerEloClassic.elo, peak: playerEloClassic.peak } : undefined}
            experimentalSummary={playerEloExperimental ? { elo: playerEloExperimental.elo, peak: playerEloExperimental.peak } : undefined}
        >
        <div className="space-y-6 max-w-2xl mx-auto">
            <div className="card p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-4 min-w-0 flex-1">
                        <Link href={`/players?league=${league.slug}`} className="text-muted hover:text-foreground mt-2 shrink-0">
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <PlayerAvatar name={playerName} photoUrl={photoUrl} size="xl" />
                        <div className="flex-1 min-w-0 pt-1">
                            <h1 className="text-2xl font-bold tracking-tight break-words">{playerName}</h1>
                            <p className="text-sm text-muted">{league.name}</p>
                        </div>
                    </div>
                    {hasElo && (
                        <div className="w-full sm:w-auto sm:shrink-0 border-t border-white/[0.06] pt-4 sm:border-0 sm:pt-0">
                            <PlayerEloHeaderBadge />
                        </div>
                    )}
                </div>
            </div>

            {isOwner && (
                <div className="card-subtle border-emerald-500/25 px-4 py-3 text-sm text-emerald-200/90">
                    Conta Google ligada — podes alterar o teu nome e a foto de perfil abaixo.
                </div>
            )}

            {admin && (
                <PlayerEmailForm playerName={playerName} leagueId={league.id} currentEmail={playerEmail} />
            )}

            {canEditProfile && (
                <>
                    <RenamePlayerForm
                        playerName={playerName}
                        leagueId={league.id}
                        leagueSlug={league.slug}
                        forPlayer={!admin}
                    />
                    <PlayerPhotoForm playerName={playerName} leagueId={league.id} currentPhotoUrl={photoUrl} />
                </>
            )}

            {/* Overall Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { label: 'Jogos', value: totals.games },
                    { label: 'Vitórias', value: totals.wins },
                    { label: 'Empates', value: totals.draws },
                    { label: 'Derrotas', value: totals.losses },
                    { label: 'Pontos', value: totals.points },
                    { label: 'Goal Diff', value: totals.goalsDiff > 0 ? `+${totals.goalsDiff}` : String(totals.goalsDiff) },
                    { label: 'Win Rate', value: `${winRate}%` },
                    { label: 'Elo Peak', value: hasElo ? null : '-', isEloPeak: true },
                ].map(stat => (
                    <div key={stat.label} className="card-subtle p-3 text-center">
                        <div className="text-lg font-bold">
                            {'isEloPeak' in stat && stat.isEloPeak ? <PlayerEloPeakStat /> : stat.value}
                        </div>
                        <div className="text-xs text-muted">{stat.label}</div>
                    </div>
                ))}
            </div>

            {/* Season Breakdown */}
            <div>
                <h2 className="font-semibold text-sm mb-2">Por Season</h2>
                <div className="data-table-wrap overflow-hidden">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th className="px-3 py-2 text-left font-medium">Season</th>
                                <th className="px-3 py-2 text-center font-medium">J</th>
                                <th className="px-3 py-2 text-center font-medium">V</th>
                                <th className="px-3 py-2 text-center font-medium">E</th>
                                <th className="px-3 py-2 text-center font-medium">D</th>
                                <th className="px-3 py-2 text-center font-medium">Pts</th>
                                <th className="px-3 py-2 text-center font-medium">GD</th>
                            </tr>
                        </thead>
                        <tbody>
                            {seasonRows.map(row => (
                                <tr key={String(row.id)}>
                                    <td className="px-3 py-2 font-medium">S{row.season}</td>
                                    <td className="px-3 py-2 text-center">{row.games ?? 0}</td>
                                    <td className="px-3 py-2 text-center">{row.wins ?? 0}</td>
                                    <td className="px-3 py-2 text-center">{row.draws ?? 0}</td>
                                    <td className="px-3 py-2 text-center">{row.losses ?? 0}</td>
                                    <td className="px-3 py-2 text-center font-medium">{row.points ?? 0}</td>
                                    <td className="px-3 py-2 text-center">{row.goals_diff ?? 0}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MVP Stats */}
            {mvpStats.totalVotes > 0 && (
                <div>
                    <h2 className="font-semibold text-sm mb-2">Prémios MVP</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                            { label: '⭐ Melhor em Campo', value: mvpStats.bestPlayer },
                            { label: '⚡ Desequilibrador', value: mvpStats.disruptor },
                            { label: '🧱 Muralha', value: mvpStats.wall },
                            { label: '⚽ Melhor Golo', value: mvpStats.bestGoal },
                        ].map(stat => (
                            <div key={stat.label} className="card-subtle p-3 text-center">
                                <div className="text-lg font-bold">{stat.value}x</div>
                                <div className="text-xs text-muted">{stat.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <PlayerEloHistorySection
                classicHistory={eloHistoryClassic}
                experimentalHistory={eloHistoryExperimental}
                leagueSlug={league.slug}
            />

            {hasElo && (
                <div className="text-center">
                    <Link
                        href={`/players/elo?league=${league.slug}`}
                        className="text-sm text-accent hover:underline"
                    >
                        Ver gráfico Elo completo →
                    </Link>
                </div>
            )}
        </div>
        </PlayerEloProvider>
    );
}
