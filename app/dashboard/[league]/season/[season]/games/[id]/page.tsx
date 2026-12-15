import { computeEloSnapshotForGame, fetchGame, fetchGameComments, getLeagueBySlug } from "@/app/lib/data";
import GameEloBreakdownSwitch from "@/app/components/GameEloBreakdownSwitch";
import GameVoteResults from "@/app/components/GameVoteResults";
import GameComments from "@/app/components/GameComments";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { isAdmin } from "@/app/lib/authz";

export default async function Page({ params }: { params: Promise<{ id: string; season: string; league: string }> }) {
    const { id, season, league: leagueSlug } = await params;
    const seasonNumber = Number(season);
    const league = await getLeagueBySlug(leagueSlug);
    if (!league) notFound();

    const game = await fetchGame(id);
    if (!game) return <div>Game not found</div>;

    const hasResult = game.brancos_score != null && game.pretos_score != null;
    const gameId = game.id as number;
    const [eloSnapshotTeam, eloSnapshotOpponent, comments, session] = await Promise.all([
        hasResult ? computeEloSnapshotForGame(league.id, gameId, 'team') : null,
        hasResult ? computeEloSnapshotForGame(league.id, gameId, 'opponentAvg') : null,
        fetchGameComments(gameId),
        auth(),
    ]);

    return (
        <div className="w-full flex flex-col items-center gap-2">
            <div className="w-full sm:w-fit flex flex-row items-center justify-center bg-gray-800 p-4 rounded-md text-white">
                <Link href={`/dashboard/${leagueSlug}/season/${seasonNumber}/games`} className="mr-4">
                    <ArrowLeft className="w-4 h-4" />
                </Link>
                <h1>Jogo #{game.numero}</h1>
            </div>
            <p className="text-gray-600 text-sm">Data: {new Date(game.date).toLocaleDateString('pt-PT')}</p>
            {hasResult ? (
                <p className="text-xl font-bold">{game.brancos_score} - {game.pretos_score}</p>
            ) : (
                <p className="text-sm font-medium text-amber-600">⏳ Resultado por adicionar</p>
            )}

            {eloSnapshotTeam && eloSnapshotOpponent && (
                <div className="w-full mt-2">
                    <GameEloBreakdownSwitch
                        teamSnapshot={eloSnapshotTeam}
                        opponentSnapshot={eloSnapshotOpponent}
                        leagueSlug={leagueSlug}
                    />
                </div>
            )}

            <div className="w-full mt-4 pt-4 border-t">
                <GameVoteResults gameId={gameId} gameNumero={game.numero} leagueId={league.id} leagueSlug={leagueSlug} />
            </div>

            <div className="w-full max-w-2xl mx-auto mt-4">
                <GameComments gameId={gameId} comments={comments} isAdmin={isAdmin(session)} />
            </div>
        </div>
    );
}
