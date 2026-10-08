import {
    computeEloRatings,
    computeEloRatingsVsOpponentAvg,
    getAllLeagues,
    getLeagueBySlug,
    getLeagueSeasons,
} from "@/app/lib/data";
import Link from "next/link";
import EloTable from "../EloTable";

export const dynamic = 'force-dynamic';

type SearchParams = { [key: string]: string | string[] | undefined };

export default async function EloExperimentPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
    const sp = await searchParams;
    const leagueParam = Array.isArray(sp?.league) ? sp?.league[0] : sp?.league;
    const seasonParam = Array.isArray(sp?.season) ? sp?.season[0] : sp?.season;

    const leagues = await getAllLeagues();
    const league = leagueParam
        ? await getLeagueBySlug(leagueParam)
        : leagues[0];

    if (!league) return <div>Liga nao encontrada</div>;

    const season = seasonParam && seasonParam !== 'overall'
        ? Number(seasonParam)
        : undefined;

    const [experimental, classic, seasons] = await Promise.all([
        computeEloRatingsVsOpponentAvg(league.id, season),
        computeEloRatings(league.id, season),
        getLeagueSeasons(league.id),
    ]);

    const leagueQuery = `league=${league.slug}`;

    return (
        <div className="space-y-6">
            <div>
                <p className="text-sm mb-2">
                    <Link href={`/players/elo?${leagueQuery}`} className="text-blue-600 hover:underline">
                        ← Elo oficial (equipa)
                    </Link>
                </p>
                <h2 className="text-xl font-semibold">{league.name} — Elo experimental</h2>
                <p className="text-sm text-gray-600 mt-1">
                    Cada jogador ganha ou perde pontos com base no seu Elo face à <strong>média da equipa adversária</strong>,
                    não face à média da própria equipa. Mesmas regras: início 1000, K=32, multiplicador de goleada.
                </p>
                <p className="text-xs text-gray-500 mt-2">
                    Coluna <strong>Δ</strong>: diferença vs Elo clássico. Coluna <strong>Pos.</strong>: subidas no ranking
                    (+N = N posições acima do ranking clássico).
                </p>
            </div>

            <EloTable
                ratings={experimental}
                compareRatings={classic}
                seasons={seasons}
                currentSeason={season}
                leagueSlug={league.slug}
                eloColumnLabel="Elo exp."
                showFaq={false}
            />
        </div>
    );
}
