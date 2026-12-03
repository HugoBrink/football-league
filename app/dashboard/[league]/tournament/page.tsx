import { fetchPlayers, getLeagueBySlug } from "@/app/lib/data";
import { Player } from "@/app/lib/definitions";
import {
    computeCupNotifications,
    cupHasMeaningfulProgress,
    fetchCupById,
    fetchCupsForLeague,
    fetchTournamentMatches,
    getActiveCup,
    getCupParticipantIds,
} from "@/app/lib/tournament";
import { auth } from "@/auth";
import { createTournamentBracket } from "./actions";
import ClearTournamentButton from "./ClearTournamentButton";
import TournamentBracket from "./TournamentBracket";
import CupNotifications from "./CupNotifications";
import CupPalmares from "./CupPalmares";
import { notFound } from "next/navigation";
import { Trophy } from "lucide-react";
import Link from "next/link";
import AddCupPlayers from "./AddCupPlayers";

export default async function TournamentPage({
    params,
    searchParams,
}: {
    params: Promise<{ league: string }>;
    searchParams: Promise<{ cup?: string }>;
}) {
    const { league: leagueSlug } = await params;
    const { cup: cupParam } = await searchParams;
    const league = await getLeagueBySlug(leagueSlug);
    if (!league) notFound();

    const [activeCup, allCups, players, session] = await Promise.all([
        getActiveCup(league.id),
        fetchCupsForLeague(league.id),
        fetchPlayers(league.current_season, league.id),
        auth(),
    ]);

    const viewingCupId = cupParam ? Number(cupParam) : activeCup?.id;
    const viewingCup =
        viewingCupId != null && !Number.isNaN(viewingCupId)
            ? allCups.find(c => c.id === viewingCupId) ??
              (await fetchCupById(viewingCupId))
            : null;

    const matches =
        viewingCup != null
            ? await fetchTournamentMatches(viewingCup.id)
            : [];

    const notifications =
        activeCup && viewingCup?.id === activeCup.id
            ? await computeCupNotifications(league.id)
            : { forcedCaptainPairs: [], absenceWarnings: [] };

    const playerMap = new Map(players.map((p: Player) => [String(p.id), p.name]));

    const createBracketWithLeague = async (playerIds: string[], cupName: string) => {
        'use server';
        return createTournamentBracket(leagueSlug, playerIds, cupName);
    };

    const showNewCup = !!session?.user && !activeCup && !cupParam;

    const participantIds =
        viewingCup != null ? await getCupParticipantIds(viewingCup.id) : [];
    const cupInProgress =
        viewingCup != null ? await cupHasMeaningfulProgress(viewingCup.id) : false;
    const canAddPlayers =
        !!session?.user &&
        activeCup?.id === viewingCup?.id &&
        viewingCup?.status === 'active' &&
        matches.length > 0 &&
        !cupInProgress;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    {viewingCup ? (
                        <>
                            <h2 className="text-xl font-semibold flex items-center gap-2">
                                {viewingCup.status === 'completed' && (
                                    <Trophy className="w-6 h-6 text-yellow-500" />
                                )}
                                {viewingCup.name}
                                <span className="text-base font-normal text-gray-500">
                                    — Edição {viewingCup.edition}
                                </span>
                            </h2>
                            {viewingCup.status === 'completed' && viewingCup.winner_id != null && (
                                <p className="text-sm text-green-700 font-medium mt-1">
                                    Campeão: {playerMap.get(String(viewingCup.winner_id)) ?? '?'}
                                </p>
                            )}
                            {viewingCup.status === 'active' && (
                                <p className="text-sm text-gray-600">Taça em curso · torneio eliminatório 1v1</p>
                            )}
                        </>
                    ) : (
                        <>
                            <h2 className="text-xl font-semibold">Taça — {league.name}</h2>
                            <p className="text-sm text-gray-600">Nenhuma taça ativa</p>
                        </>
                    )}
                </div>
                {session?.user && activeCup && viewingCup?.id === activeCup.id && matches.length > 0 && (
                    <ClearTournamentButton leagueSlug={leagueSlug} />
                )}
            </div>

            {!activeCup && session?.user && cupParam && viewingCup?.status === 'completed' && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900 flex flex-wrap items-center justify-between gap-2">
                    <span>Esta taça já terminou. Podes iniciar a próxima edição.</span>
                    <Link
                        href={`/dashboard/${leagueSlug}/tournament`}
                        className="font-medium text-blue-700 hover:underline"
                    >
                        Criar nova taça →
                    </Link>
                </div>
            )}

            <CupPalmares
                cups={allCups}
                leagueSlug={leagueSlug}
                playerNames={playerMap}
                viewingCupId={viewingCup?.id}
            />

            {session?.user &&
                activeCup?.id === viewingCup?.id &&
                (notifications.forcedCaptainPairs.length > 0 || notifications.absenceWarnings.length > 0) && (
                    <CupNotifications notifications={notifications} />
                )}

            {session?.user &&
                activeCup?.id === viewingCup?.id &&
                matches.length > 0 &&
                viewingCup?.status === 'active' && (
                    <AddCupPlayers
                        leagueSlug={leagueSlug}
                        allPlayers={players.map((p: Player) => ({
                            id: String(p.id),
                            name: p.name,
                        }))}
                        participantIds={participantIds}
                        canAddPlayers={canAddPlayers}
                        blockReason={
                            cupInProgress
                                ? 'Não é possível adicionar jogadores depois de jogos da taça decididos. Usa W.O. ou limpa a taça.'
                                : undefined
                        }
                    />
                )}

            <TournamentBracket
                matches={matches}
                players={players.map((p: Player) => ({ id: String(p.id), name: p.name }))}
                onCreateBracket={createBracketWithLeague}
                isAdmin={!!session?.user}
                showCreateForm={showNewCup || (!!activeCup && matches.length === 0 && viewingCup?.id === activeCup.id)}
                defaultCupName={allCups.length === 0 ? 'Taça Mocamfe' : 'Taça de Inverno'}
            />
        </div>
    );
}