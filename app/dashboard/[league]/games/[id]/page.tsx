import { computeEloSnapshotForGame, fetchGame, fetchGameComments, fetchGamePlayerNames, fetchGameTeamsWithElo, fetchVoterNames, fetchPaidPlayers, getLeagueBySlug } from "@/app/lib/data";
import { DeleteGame } from "@/app/components/DeleteGame";
import { EditGame } from "@/app/components/EditGame";
import GameEloBreakdownSwitch from "@/app/components/GameEloBreakdownSwitch";
import GameVoteResults from "@/app/components/GameVoteResults";
import GameComments from "@/app/components/GameComments";
import AddResultForm from "@/app/components/AddResultForm";
import AdminPaymentToggle from "@/app/components/AdminPaymentToggle";
import { detectCupMatchesForGame, getRoundName, calculateTotalRounds, fetchActiveTournamentMatches } from "@/app/lib/tournament";
import EloSimulation from "@/app/components/EloSimulation";
import { Game } from "@/app/lib/definitions";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin } from "@/app/lib/authz";
import PlayerLink from "@/app/components/PlayerLink";
import {
    gameTeamColumn,
    gameTeamHeader,
    gameTeamList,
    gameTeamPair,
    gameTeamRow,
    gameTeamPlayerLink,
} from "@/app/components/gameTeamLayout";
import GamePlayerFeeEditor from "@/app/components/GamePlayerFeeEditor";
import { formatFeeEuros, resolvePlayerFeeCents } from "@/app/lib/playerFee";

export default async function Page({ params }: { params: Promise<{ id: string; league: string }> }) {
    const { id, league: leagueSlug } = await params;
    const league = await getLeagueBySlug(leagueSlug);
    if (!league) notFound();

    const game = await fetchGame(id);
    if (!game) return <div>Game not found</div>;

    const hasResult = game.brancos_score != null && game.pretos_score != null;
    const gameId = game.id as number;

    const brancosIds = [
        ...(game.brancos_players as any[]).map(String),
        ...(game.brancos_captain ? [String(game.brancos_captain)] : []),
    ];
    const pretosIds = [
        ...(game.pretos_players as any[]).map(String),
        ...(game.pretos_captain ? [String(game.pretos_captain)] : []),
    ];

    const [eloSnapshotTeam, eloSnapshotOpponent, teamsWithElo, session, voters, paidPlayers, playerNames, comments, cupMatches, allTournamentMatches] = await Promise.all([
        hasResult ? computeEloSnapshotForGame(league.id, gameId, 'team') : null,
        hasResult ? computeEloSnapshotForGame(league.id, gameId, 'opponentAvg') : null,
        fetchGameTeamsWithElo(gameId),
        auth(),
        fetchVoterNames(gameId),
        fetchPaidPlayers(gameId),
        fetchGamePlayerNames(gameId),
        fetchGameComments(gameId),
        detectCupMatchesForGame(brancosIds, pretosIds, league.id, new Date(game.date), gameId),
        fetchActiveTournamentMatches(league.id),
    ]);

    const voterSet = new Set(voters);
    const paidSet = new Set(paidPlayers);
    const admin = isAdmin(session);
    const playerFeeCents = resolvePlayerFeeCents(game, league);
    const feeLabel = formatFeeEuros(playerFeeCents);

    return (
        <div className="w-full flex flex-col items-center gap-2">
            <div className="w-full sm:w-fit flex flex-row items-center justify-center card px-6 py-4">
                <Link href={`/dashboard/${leagueSlug}/games`} className="mr-4">
                    <ArrowLeft className="w-4 h-4" />
                </Link>
                <h1>Jogo #{game.numero}</h1>
            </div>
            <p className="text-muted text-sm">Data: {new Date(game.date).toLocaleDateString('pt-PT')}</p>

            {hasResult ? (
                <p className="text-xl font-bold">{game.brancos_score} - {game.pretos_score}</p>
            ) : (
                <div className="card-subtle border-amber-500/30 px-4 py-2 text-amber-300/90 text-sm font-medium">
                    ⏳ Resultado por adicionar
                </div>
            )}

            {/* Pre-game Elo preview (no result yet) */}
            {!hasResult && teamsWithElo && (
                <div className="w-full mt-2">
                    <div className="w-full max-w-2xl mx-auto space-y-3">
                        <div className="text-center">
                            <h3 className="font-semibold text-sm">Elo Preview (pré-jogo)</h3>
                            {(() => {
                                const diff = teamsWithElo.brancosAvg - teamsWithElo.pretosAvg;
                                const label = diff > 5 ? 'Brancos favoritos' : diff < -5 ? 'Pretos favoritos' : 'Equipas equilibradas';
                                return <p className="text-xs text-gray-500">{label} ({Math.abs(diff)} pts diferença)</p>;
                            })()}
                        </div>
                        <div className={gameTeamPair}>
                            {[
                                { label: 'Brancos', players: teamsWithElo.brancos, avg: teamsWithElo.brancosAvg, bg: 'team-brancos' },
                                { label: 'Pretos', players: teamsWithElo.pretos, avg: teamsWithElo.pretosAvg, bg: 'team-pretos' },
                            ].map(team => (
                                <div key={team.label} className={gameTeamColumn}>
                                    <div className={`${gameTeamHeader} ${team.bg}`}>
                                        <div className="font-bold text-sm">{team.label}</div>
                                        <div className="mt-1 text-xs opacity-70">Elo médio: {team.avg}</div>
                                    </div>
                                    <div className={gameTeamList}>
                                        {team.players.map(p => (
                                            <div key={p.name} className={gameTeamRow}>
                                                <span className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
                                                    <PlayerLink
                                                        name={p.name}
                                                        leagueSlug={leagueSlug}
                                                        size="xs"
                                                        photoEmphasis="compact"
                                                        className={gameTeamPlayerLink}
                                                    />
                                                    {p.isCaptain && <span className="shrink-0 text-xs text-amber-400/90">©</span>}
                                                </span>
                                                <span className="shrink-0 text-xs text-muted tabular-nums">{p.elo}</span>
                                                {voterSet.has(p.name) && <span title="Votou" className="shrink-0 text-xs">🗳️</span>}
                                                {paidSet.has(p.name) && <span title={`Pagou ${feeLabel}`} className="shrink-0 text-xs">💰</span>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                    <EloSimulation brancosAvg={teamsWithElo.brancosAvg} pretosAvg={teamsWithElo.pretosAvg} />

                    {admin && (
                        <div className="mt-4">
                            <AddResultForm gameId={gameId} leagueSlug={leagueSlug} />
                        </div>
                    )}
                </div>
            )}

            {/* Post-game Elo breakdown (has result) */}
            {hasResult && eloSnapshotTeam && eloSnapshotOpponent && (
                <div className="w-full mt-2">
                    <GameEloBreakdownSwitch
                        teamSnapshot={eloSnapshotTeam}
                        opponentSnapshot={eloSnapshotOpponent}
                        voterSet={voterSet}
                        paidSet={paidSet}
                        paidFeeLabel={feeLabel}
                        leagueSlug={leagueSlug}
                    />
                </div>
            )}

            {/* Cup matches detected */}
            {cupMatches.length > 0 && (
                <div className="w-full max-w-2xl mx-auto mt-3">
                    <div className="card-subtle border-yellow-500/25 p-3 space-y-2">
                        <h4 className="text-sm font-semibold text-yellow-300/90 flex items-center gap-1.5">
                            🏆 {!hasResult ? 'Jogos da Taça neste jogo' : 'Jogos da Taça decididos'}
                        </h4>
                        {cupMatches.map(cm => {
                            const totalRounds = calculateTotalRounds(allTournamentMatches.filter(m => m.round === 1).length * 2);
                            const roundName = getRoundName(cm.round, totalRounds);
                            return (
                                <div key={cm.matchId} className="flex items-center gap-2 text-sm">
                                    <span className="text-xs font-medium text-yellow-200/90 bg-yellow-500/15 rounded-lg px-2 py-0.5">
                                        {roundName}
                                    </span>
                                    <PlayerLink name={cm.player1Name} leagueSlug={leagueSlug} size="xs" />
                                    <span className="text-yellow-500/80 font-bold text-xs">vs</span>
                                    <PlayerLink name={cm.player2Name} leagueSlug={leagueSlug} size="xs" />
                                </div>
                            );
                        })}
                        {!hasResult && (
                            <p className="text-xs text-yellow-600">O resultado deste jogo decide automaticamente estes confrontos da taça.</p>
                        )}
                    </div>
                </div>
            )}

            {/* Admin: Payment management */}
            {admin && playerNames.length > 0 && (
                <div className="w-full max-w-md mx-auto mt-4 card p-4 space-y-3">
                    <h3 className="font-semibold text-center text-sm">
                        💰 Pagamentos · {feeLabel}
                        <span className="ml-1 font-normal text-xs text-muted">
                            ({paidPlayers.length}/{playerNames.length} pagos)
                        </span>
                    </h3>
                    <GamePlayerFeeEditor gameId={gameId} leagueSlug={leagueSlug} feeCents={playerFeeCents} />
                    <div className="space-y-1.5">
                        {playerNames.map(name => (
                            <AdminPaymentToggle
                                key={name}
                                gameId={gameId}
                                playerName={name}
                                isPaid={paidSet.has(name)}
                                leagueSlug={leagueSlug}
                            />
                        ))}
                    </div>
                </div>
            )}

            <div className="w-full mt-4 pt-4 border-t">
                <GameVoteResults gameId={gameId} gameNumero={game.numero} leagueId={league.id} leagueSlug={leagueSlug} showAdminControls={admin} />
            </div>

            <div className="w-full max-w-2xl mx-auto mt-4">
                <GameComments gameId={gameId} comments={comments} isAdmin={admin} />
            </div>

            {admin && (
                <div className="flex gap-2 mt-2">
                    <DeleteGame game={game as Game} leagueSlug={leagueSlug} />
                    <EditGame game={game as Game} leagueSlug={leagueSlug} />
                </div>
            )}
        </div>
    );
}
