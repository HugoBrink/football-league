import Add from "@/app/components/Add";
import GameMatchCard from "@/app/components/GameMatchCard";
import { fetchGames, fetchPlayersNames, getLeagueBySlug } from "@/app/lib/data";
import { leagueTheme } from "@/app/components/leagueTheme";
import Link from "next/link";
import { notFound } from "next/navigation";

export default async function Games({ params }: { params: Promise<{ league: string }> }) {
    const { league: leagueSlug } = await params;
    const league = await getLeagueBySlug(leagueSlug);
    if (!league) notFound();

    const [games, players] = await Promise.all([
        fetchGames(league.current_season, league.id),
        fetchPlayersNames(league.current_season, league.id)
    ]);

    const playerMap = new Map(players.map((player) => [BigInt(player.id), player.name]));
    const sorted = [...games].sort((a: { numero: number }, b: { numero: number }) => b.numero - a.numero);
    const theme = leagueTheme(leagueSlug);

  const pending = sorted.filter((g: { brancos_score: number | null }) => g.brancos_score == null).length;
    const played = sorted.length - pending;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="space-y-2">
                    <h1 className="page-title">Jogos</h1>
                    <p className="text-sm text-muted">{league.name} · Season {league.current_season}</p>
                    <div className="flex flex-wrap gap-2">
                        <span
                            className="text-xs font-semibold px-3 py-1 rounded-full border"
                            style={{ color: theme.accent, borderColor: theme.accentMuted, background: theme.accentMuted }}
                        >
                            {sorted.length} jogos
                        </span>
                        <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                            {played} com resultado
                        </span>
                        {pending > 0 && (
                            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25">
                                {pending} por marcar
                            </span>
                        )}
                    </div>
                </div>
                <Add type="games" leagueSlug={leagueSlug} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {sorted.map((game: any) => (
                    <GameMatchCard
                        key={game.id}
                        game={game}
                        leagueSlug={leagueSlug}
                        capBrancos={playerMap.get(BigInt(game.brancos_captain ?? '0')) ?? '-'}
                        capPretos={playerMap.get(BigInt(game.pretos_captain ?? '0')) ?? '-'}
                    />
                ))}
            </div>

            {sorted.length === 0 && (
                <div className="card p-10 text-center text-muted">
                    <p className="text-4xl mb-3">🏟️</p>
                    <p>Ainda não há jogos nesta season.</p>
                    <Link href={`/dashboard/${leagueSlug}`} className="btn-ghost mt-4 inline-flex">
                        Ver classificação
                    </Link>
                </div>
            )}
        </div>
    );
}