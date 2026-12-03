'use server'

import {
    addPlayersToCup,
    clearTournament,
    createCup,
    createInitialBracket,
    fetchTournamentMatches,
    getActiveCup,
} from "@/app/lib/tournament";
import { getLeagueBySlug } from "@/app/lib/data";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

export async function createTournamentBracket(leagueSlug: string, playerIds: string[], cupName: string) {
    const session = await auth();
    if (!session?.user) throw new Error('Not authorized');
    const league = await getLeagueBySlug(leagueSlug);
    if (!league) throw new Error('League not found');

    let cup = await getActiveCup(league.id);
    if (!cup) {
        cup = await createCup(league.id, league.current_season, cupName);
    } else {
        const existing = await fetchTournamentMatches(cup.id);
        if (existing.length > 0) {
            throw new Error('A taça ativa já tem sorteio. Cria uma nova taça ou limpa a atual.');
        }
    }

    await createInitialBracket(playerIds, cup.id, league.current_season, league.id);
    revalidatePath(`/dashboard/${leagueSlug}/tournament`);
}

export async function createNewCupAction(leagueSlug: string, name: string) {
    const session = await auth();
    if (!session?.user) throw new Error('Not authorized');
    const league = await getLeagueBySlug(leagueSlug);
    if (!league) throw new Error('League not found');

    const cup = await createCup(league.id, league.current_season, name);
    revalidatePath(`/dashboard/${leagueSlug}/tournament`);
    return cup.id;
}

export async function addPlayersToCupAction(
    leagueSlug: string,
    playerIds: string[],
    preserveDraw: boolean,
) {
    const session = await auth();
    if (!session?.user) throw new Error('Not authorized');
    const league = await getLeagueBySlug(leagueSlug);
    if (!league) throw new Error('League not found');

    const cup = await getActiveCup(league.id);
    if (!cup) throw new Error('Não há taça ativa');

    await addPlayersToCup(cup.id, playerIds, league.current_season, league.id, { preserveDraw });
    revalidatePath(`/dashboard/${leagueSlug}/tournament`);
}

export async function clearTournamentAction(leagueSlug: string) {
    const session = await auth();
    if (!session?.user) throw new Error('Not authorized');
    const league = await getLeagueBySlug(leagueSlug);
    if (!league) throw new Error('League not found');

    const cup = await getActiveCup(league.id);
    if (!cup) throw new Error('Não há taça ativa');

    await clearTournament(cup.id);
    revalidatePath(`/dashboard/${leagueSlug}/tournament`);
}