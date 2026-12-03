import prisma from "./client";

export type Cup = {
    id: number;
    league_id: number;
    season: number;
    name: string;
    edition: number;
    status: string;
    winner_id: bigint | null;
    completed_at: Date | null;
    created_at: Date;
};

export type TournamentMatch = {
    id: number;
    cup_id: number | null;
    season: number;
    league_id: number;
    round: number;
    position: number;
    player_id: bigint;
    opponent_id: bigint | null;
    winner_id: bigint | null;
    game_id: number | null;
    walkover: boolean;
    walkover_reason: string | null;
};

export function getRoundName(round: number, totalRounds: number): string {
    if (round === totalRounds) return 'Final';
    if (round === totalRounds - 1) return 'Semi Final';
    if (round === totalRounds - 2) return 'Quartas de Final';
    if (round === totalRounds - 3) return 'Oitavas de Final';
    return `Ronda ${round}`;
}

export function calculateTotalRounds(playerCount: number): number {
    return Math.ceil(Math.log2(playerCount));
}

/** Total bracket depth from stored matches (matches TournamentBracket UI logic). */
export function computeTotalRoundsFromBracket(matches: { round: number }[]): number {
    const r1 = matches.filter(m => m.round === 1);
    if (r1.length === 0) {
        return matches.length > 0 ? Math.max(...matches.map(m => m.round)) : 0;
    }
    const totalSlots = r1.length * 2;
    return Math.max(
        Math.ceil(Math.log2(totalSlots)),
        matches.length > 0 ? Math.max(...matches.map(m => m.round)) : 0,
    );
}

export async function getActiveCup(leagueId: number): Promise<Cup | null> {
    return prisma.cups.findFirst({
        where: { league_id: leagueId, status: 'active' },
        orderBy: { created_at: 'desc' },
    });
}

export async function fetchCupById(cupId: number): Promise<Cup | null> {
    return prisma.cups.findUnique({ where: { id: cupId } });
}

export async function fetchCupsForLeague(leagueId: number): Promise<Cup[]> {
    return prisma.cups.findMany({
        where: { league_id: leagueId },
        orderBy: [{ edition: 'desc' }],
    });
}

export async function fetchCompletedCups(leagueId: number): Promise<Cup[]> {
    return prisma.cups.findMany({
        where: { league_id: leagueId, status: 'completed' },
        orderBy: [{ edition: 'desc' }],
    });
}

export async function createCup(leagueId: number, season: number, name: string): Promise<Cup> {
    const active = await getActiveCup(leagueId);
    if (active) {
        throw new Error('Ja existe uma taça ativa. Termina-a ou remove-a antes de criar outra.');
    }

    const maxEdition = await prisma.cups.aggregate({
        where: { league_id: leagueId },
        _max: { edition: true },
    });
    const edition = (maxEdition._max.edition ?? 0) + 1;

    return prisma.cups.create({
        data: {
            league_id: leagueId,
            season,
            name: name.trim() || `Taça — Edição ${edition}`,
            edition,
            status: 'active',
        },
    });
}

export async function fetchTournamentMatches(cupId: number) {
    return prisma.tournament_mocamfe.findMany({
        where: { cup_id: cupId },
        orderBy: [{ round: 'asc' }, { position: 'asc' }],
    });
}

export async function fetchActiveTournamentMatches(leagueId: number) {
    const cup = await getActiveCup(leagueId);
    if (!cup) return [];
    return fetchTournamentMatches(cup.id);
}

export async function clearTournament(cupId: number) {
    await prisma.tournament_mocamfe.deleteMany({ where: { cup_id: cupId } });
    await prisma.cups.delete({ where: { id: cupId } });
}

export async function createInitialBracket(
    playerIds: string[],
    cupId: number,
    season: number,
    leagueId: number,
) {
    await prisma.tournament_mocamfe.deleteMany({ where: { cup_id: cupId } });

    const shuffled = [...playerIds].sort(() => Math.random() - 0.5);
    const n = shuffled.length;
    const totalSlots = Math.pow(2, Math.ceil(Math.log2(n)));
    const byeCount = totalSlots - n;

    const byePlayers = shuffled.slice(0, byeCount);
    const r1Players = shuffled.slice(byeCount);

    const matches: {
        cup_id: number;
        season: number;
        league_id: number;
        round: number;
        position: number;
        player_id: bigint;
        opponent_id: bigint | null;
        winner_id: bigint | null;
        game_id: number | null;
        walkover: boolean;
        walkover_reason: string | null;
    }[] = [];

    const actualR1Matches = r1Players.length / 2;
    for (let i = 0; i < r1Players.length; i += 2) {
        const position = Math.floor(i / 2) + 1;
        matches.push({
            cup_id: cupId,
            season,
            league_id: leagueId,
            round: 1,
            position,
            player_id: BigInt(r1Players[i]),
            opponent_id: BigInt(r1Players[i + 1]),
            winner_id: null,
            game_id: null,
            walkover: false,
            walkover_reason: null,
        });
    }

    for (let i = 0; i < byeCount; i++) {
        const position = actualR1Matches + i + 1;
        matches.push({
            cup_id: cupId,
            season,
            league_id: leagueId,
            round: 1,
            position,
            player_id: BigInt(byePlayers[i]),
            opponent_id: null,
            winner_id: BigInt(byePlayers[i]),
            game_id: null,
            walkover: true,
            walkover_reason: 'BYE',
        });

        const r2Position = Math.ceil(position / 2);
        const existingR2 = matches.find(m => m.round === 2 && m.position === r2Position);
        if (!existingR2) {
            matches.push({
                cup_id: cupId,
                season,
                league_id: leagueId,
                round: 2,
                position: r2Position,
                player_id: BigInt(byePlayers[i]),
                opponent_id: null,
                winner_id: null,
                game_id: null,
                walkover: false,
                walkover_reason: null,
            });
        } else if (!existingR2.opponent_id) {
            existingR2.opponent_id = BigInt(byePlayers[i]);
        }
    }

    await prisma.tournament_mocamfe.createMany({ data: matches });
}

/** All players entered in round 1 of the cup. */
export async function getCupParticipantIds(cupId: number): Promise<string[]> {
    const r1 = await prisma.tournament_mocamfe.findMany({
        where: { cup_id: cupId, round: 1 },
        select: { player_id: true, opponent_id: true },
    });
    const ids = new Set<string>();
    for (const m of r1) {
        ids.add(String(m.player_id));
        if (m.opponent_id) ids.add(String(m.opponent_id));
    }
    return [...ids];
}

/** True once any match was decided by a real game, walkover, or non-BYE advancement. */
export async function cupHasMeaningfulProgress(cupId: number): Promise<boolean> {
    const decided = await prisma.tournament_mocamfe.findFirst({
        where: {
            cup_id: cupId,
            OR: [
                { game_id: { not: null } },
                {
                    winner_id: { not: null },
                    NOT: { walkover: true, walkover_reason: 'BYE' },
                },
            ],
        },
    });
    return !!decided;
}

async function resetSingleByeAdvancement(cupId: number, r1Position: number, byePlayerId: bigint) {
    const r2pos = Math.ceil(r1Position / 2);
    const r2 = await prisma.tournament_mocamfe.findFirst({
        where: { cup_id: cupId, round: 2, position: r2pos },
    });
    if (!r2 || r2.winner_id != null) return;

    if (r2.player_id === byePlayerId) {
        if (r2.opponent_id == null) {
            await prisma.tournament_mocamfe.delete({ where: { id: r2.id } });
        } else {
            await prisma.tournament_mocamfe.update({
                where: { id: r2.id },
                data: { player_id: r2.opponent_id, opponent_id: null },
            });
        }
    } else if (r2.opponent_id === byePlayerId) {
        await prisma.tournament_mocamfe.update({
            where: { id: r2.id },
            data: { opponent_id: null },
        });
    }
}

async function nextRound1Position(cupId: number): Promise<number> {
    const r1 = await prisma.tournament_mocamfe.findMany({
        where: { cup_id: cupId, round: 1 },
        select: { position: true },
    });
    if (r1.length === 0) return 1;
    return Math.max(...r1.map(m => m.position)) + 1;
}

async function appendRound1Pair(
    cupId: number,
    season: number,
    leagueId: number,
    player1: string,
    player2: string,
) {
    const position = await nextRound1Position(cupId);
    await prisma.tournament_mocamfe.create({
        data: {
            cup_id: cupId,
            season,
            league_id: leagueId,
            round: 1,
            position,
            player_id: BigInt(player1),
            opponent_id: BigInt(player2),
            winner_id: null,
            game_id: null,
            walkover: false,
            walkover_reason: null,
        },
    });
}

async function appendRound1Bye(
    cupId: number,
    season: number,
    leagueId: number,
    playerId: string,
) {
    const position = await nextRound1Position(cupId);
    await prisma.tournament_mocamfe.create({
        data: {
            cup_id: cupId,
            season,
            league_id: leagueId,
            round: 1,
            position,
            player_id: BigInt(playerId),
            opponent_id: null,
            winner_id: BigInt(playerId),
            game_id: null,
            walkover: true,
            walkover_reason: 'BYE',
        },
    });

    const r2Position = Math.ceil(position / 2);
    const existingR2 = await prisma.tournament_mocamfe.findFirst({
        where: { cup_id: cupId, round: 2, position: r2Position },
    });
    if (!existingR2) {
        await prisma.tournament_mocamfe.create({
            data: {
                cup_id: cupId,
                season,
                league_id: leagueId,
                round: 2,
                position: r2Position,
                player_id: BigInt(playerId),
                opponent_id: null,
                winner_id: null,
                game_id: null,
                walkover: false,
                walkover_reason: null,
            },
        });
    } else if (!existingR2.opponent_id) {
        await prisma.tournament_mocamfe.update({
            where: { id: existingR2.id },
            data: { opponent_id: BigInt(playerId) },
        });
    }
}

/** Add players without changing existing R1 pairings (BYEs first, then new matches at the end). */
export async function addPlayersPreservingDraw(
    cupId: number,
    newPlayerIds: string[],
    season: number,
    leagueId: number,
) {
    const queue = [...newPlayerIds];

    const byeMatches = await prisma.tournament_mocamfe.findMany({
        where: {
            cup_id: cupId,
            round: 1,
            walkover: true,
            walkover_reason: 'BYE',
        },
        orderBy: { position: 'asc' },
    });

    for (const bye of byeMatches) {
        if (queue.length === 0) break;
        const newId = queue.shift()!;
        await resetSingleByeAdvancement(cupId, bye.position, bye.player_id);
        await prisma.tournament_mocamfe.update({
            where: { id: bye.id },
            data: {
                opponent_id: BigInt(newId),
                winner_id: null,
                walkover: false,
                walkover_reason: null,
            },
        });
    }

    while (queue.length >= 2) {
        const p1 = queue.shift()!;
        const p2 = queue.shift()!;
        await appendRound1Pair(cupId, season, leagueId, p1, p2);
    }
    if (queue.length === 1) {
        await appendRound1Bye(cupId, season, leagueId, queue[0]!);
    }
}

/** Add participants; optionally preserve existing draw (default) or re-shuffle everyone. */
export async function addPlayersToCup(
    cupId: number,
    newPlayerIds: string[],
    season: number,
    leagueId: number,
    options?: { preserveDraw?: boolean },
) {
    if (await cupHasMeaningfulProgress(cupId)) {
        throw new Error(
            'Já há jogos da taça decididos. Não é possível adicionar jogadores — usa W.O. ou limpa a taça.',
        );
    }

    const existing = await getCupParticipantIds(cupId);
    const toAdd = newPlayerIds.filter(id => !existing.includes(id));
    if (toAdd.length === 0) {
        throw new Error('Nenhum jogador novo selecionado');
    }

    const merged = [...existing, ...toAdd];
    if (merged.length < 4) {
        throw new Error('A taça precisa de pelo menos 4 jogadores');
    }

    const preserveDraw = options?.preserveDraw !== false;
    if (preserveDraw) {
        await addPlayersPreservingDraw(cupId, toAdd, season, leagueId);
    } else {
        await createInitialBracket(merged, cupId, season, leagueId);
    }
}

export type CupMatchPreview = {
    matchId: number;
    round: number;
    player1Id: string;
    player1Name: string;
    player1Team: 'brancos' | 'pretos';
    player2Id: string;
    player2Name: string;
    player2Team: 'brancos' | 'pretos';
};

export async function detectCupMatchesForGame(
    brancosPlayerIds: string[],
    pretosPlayerIds: string[],
    leagueId: number,
    gameDate?: Date,
    gameId?: number,
): Promise<CupMatchPreview[]> {
    const cup = await getActiveCup(leagueId);
    if (!cup) return [];

    const brancosSet = new Set(brancosPlayerIds);
    const pretosSet = new Set(pretosPlayerIds);
    const allIds = [...brancosPlayerIds, ...pretosPlayerIds];

    if (allIds.length === 0) return [];

    if (gameDate) {
        const firstR1 = await prisma.tournament_mocamfe.findFirst({
            where: { cup_id: cup.id, round: 1 },
            orderBy: { created_at: 'asc' },
            select: { created_at: true },
        });
        if (!firstR1 || gameDate < firstR1.created_at) return [];
    }

    const matches = await prisma.tournament_mocamfe.findMany({
        where: {
            cup_id: cup.id,
            opponent_id: { not: null },
            OR: [
                {
                    winner_id: null,
                    AND: [
                        { player_id: { in: allIds.map(BigInt) } },
                        { opponent_id: { in: allIds.map(BigInt) } },
                    ],
                },
                ...(gameId ? [{ game_id: gameId }] : []),
            ],
        },
    });

    const players = await prisma.players.findMany({
        where: { league_id: leagueId },
        select: { id: true, name: true },
    });
    const nameById = new Map(players.map(p => [String(p.id), p.name]));

    const result: CupMatchPreview[] = [];

    for (const match of matches) {
        const pid = String(match.player_id);
        const oid = match.opponent_id ? String(match.opponent_id) : null;
        if (!oid) continue;

        const pInBrancos = brancosSet.has(pid);
        const pInPretos = pretosSet.has(pid);
        const oInBrancos = brancosSet.has(oid);
        const oInPretos = pretosSet.has(oid);

        if ((pInBrancos && oInPretos) || (pInPretos && oInBrancos)) {
            result.push({
                matchId: match.id,
                round: match.round,
                player1Id: pid,
                player1Name: nameById.get(pid) ?? '?',
                player1Team: pInBrancos ? 'brancos' : 'pretos',
                player2Id: oid,
                player2Name: nameById.get(oid) ?? '?',
                player2Team: oInBrancos ? 'brancos' : 'pretos',
            });
        }
    }

    return result;
}

type BracketMatchForPairing = {
    round: number;
    position: number;
    winner_id: bigint | null;
    game_id: number | null;
    walkover: boolean;
    created_at: Date;
};

export function getCupPairingStart(
    match: { round: number; position: number },
    allMatches: BracketMatchForPairing[],
    gameDateById: Map<number, Date>,
    tournamentStart: Date,
): Date {
    if (match.round <= 1) {
        return tournamentStart;
    }

    const prevRound = match.round - 1;
    const feederPositions = [2 * match.position - 1, 2 * match.position];
    const dates: Date[] = [];

    for (const position of feederPositions) {
        const feeder = allMatches.find(m => m.round === prevRound && m.position === position);
        if (!feeder?.winner_id) continue;
        if (feeder.game_id != null) {
            const gameDate = gameDateById.get(feeder.game_id);
            if (gameDate) dates.push(gameDate);
        } else {
            dates.push(feeder.created_at);
        }
    }

    if (dates.length === 0) return tournamentStart;
    return new Date(Math.max(...dates.map(d => d.getTime())));
}

type GameRoster = {
    date: Date;
    brancos_players: unknown;
    pretos_players: unknown;
    brancos_captain: string | null;
    pretos_captain: string | null;
};

export function countConsecutiveSameTeamGames(
    games: GameRoster[],
    playerId: string,
    opponentId: string,
    pairingStart: Date,
): number {
    let consecutiveSameTeam = 0;

    for (let i = games.length - 1; i >= 0; i--) {
        const game = games[i];
        if (game.date < pairingStart) continue;

        const brancosSet = new Set([
            ...(game.brancos_players as unknown[]).map(String),
            ...(game.brancos_captain ? [String(game.brancos_captain)] : []),
        ]);
        const pretosSet = new Set([
            ...(game.pretos_players as unknown[]).map(String),
            ...(game.pretos_captain ? [String(game.pretos_captain)] : []),
        ]);

        const allGamePlayers = new Set([...brancosSet, ...pretosSet]);
        const playerPresent = allGamePlayers.has(playerId);
        const opponentPresent = allGamePlayers.has(opponentId);

        if (!playerPresent || !opponentPresent) continue;

        const playerInBrancos = brancosSet.has(playerId);
        const opponentInBrancos = brancosSet.has(opponentId);
        if (playerInBrancos === opponentInBrancos) {
            consecutiveSameTeam++;
        } else {
            break;
        }
    }

    return consecutiveSameTeam;
}

async function undoWinnerAdvancement(
    cupId: number,
    winnerId: bigint,
    fromRound: number,
    fromPosition: number,
) {
    const nextRound = fromRound + 1;
    const nextPosition = Math.ceil(fromPosition / 2);

    const existingNext = await prisma.tournament_mocamfe.findFirst({
        where: { cup_id: cupId, round: nextRound, position: nextPosition },
    });

    if (!existingNext || existingNext.winner_id != null) return;

    if (existingNext.player_id === winnerId && existingNext.opponent_id == null) {
        await prisma.tournament_mocamfe.delete({ where: { id: existingNext.id } });
        return;
    }

    if (existingNext.opponent_id === winnerId) {
        await prisma.tournament_mocamfe.update({
            where: { id: existingNext.id },
            data: { opponent_id: null },
        });
        return;
    }

    if (existingNext.player_id === winnerId && existingNext.opponent_id != null) {
        await prisma.tournament_mocamfe.update({
            where: { id: existingNext.id },
            data: { player_id: existingNext.opponent_id, opponent_id: null },
        });
    }
}

async function reopenCupIfNeeded(cupId: number) {
    const cup = await prisma.cups.findUnique({ where: { id: cupId } });
    if (cup?.status === 'completed') {
        await prisma.cups.update({
            where: { id: cupId },
            data: { status: 'active', winner_id: null, completed_at: null },
        });
    }
}

export async function revertCupDecisionsFromGame(gameId: number, leagueId: number) {
    const decided = await prisma.tournament_mocamfe.findMany({
        where: { game_id: gameId, league_id: leagueId },
        orderBy: { round: 'desc' },
    });

    for (const match of decided) {
        if (!match.winner_id || !match.cup_id) continue;

        const allMatches = await prisma.tournament_mocamfe.findMany({
            where: { cup_id: match.cup_id },
        });
        const totalRounds = computeTotalRoundsFromBracket(allMatches);

        await undoWinnerAdvancement(match.cup_id, match.winner_id, match.round, match.position);
        await prisma.tournament_mocamfe.update({
            where: { id: match.id },
            data: { winner_id: null, game_id: null },
        });

        if (match.round >= totalRounds) {
            await reopenCupIfNeeded(match.cup_id);
        }
    }
}

async function advanceWinnerToNextRoundSlot(
    cupId: number,
    season: number,
    leagueId: number,
    match: { round: number; position: number },
    winnerId: bigint,
) {
    const nextRound = match.round + 1;
    const nextPosition = Math.ceil(match.position / 2);

    const existingNext = await prisma.tournament_mocamfe.findFirst({
        where: { cup_id: cupId, round: nextRound, position: nextPosition },
    });

    if (!existingNext) {
        await prisma.tournament_mocamfe.create({
            data: {
                cup_id: cupId,
                season,
                league_id: leagueId,
                round: nextRound,
                position: nextPosition,
                player_id: winnerId,
                opponent_id: null,
                winner_id: null,
                game_id: null,
            },
        });
    } else if (!existingNext.opponent_id) {
        await prisma.tournament_mocamfe.update({
            where: { id: existingNext.id },
            data: { opponent_id: winnerId },
        });
    }
}

/** Advance winner after a match is decided; marks cup complete on final — never creates a round after the final. */
export async function advanceWinnerAfterMatch(
    cupId: number,
    season: number,
    leagueId: number,
    match: { round: number; position: number },
    winnerId: bigint,
) {
    const allMatches = await prisma.tournament_mocamfe.findMany({
        where: { cup_id: cupId },
    });
    const totalRounds = computeTotalRoundsFromBracket(allMatches);

    if (match.round >= totalRounds) {
        await prisma.cups.update({
            where: { id: cupId },
            data: {
                status: 'completed',
                winner_id: winnerId,
                completed_at: new Date(),
            },
        });
        return;
    }

    await advanceWinnerToNextRoundSlot(cupId, season, leagueId, match, winnerId);
}

export async function updateMatchFromGame(gameId: number, leagueId: number) {
    const cup = await getActiveCup(leagueId);
    if (!cup) return null;

    const game = await prisma.games.findUnique({ where: { id: gameId } });
    if (!game) return null;

    const brancosPlayers = new Set((game.brancos_players as any[]).map(String));
    const pretosPlayers = new Set((game.pretos_players as any[]).map(String));
    if (game.brancos_captain) brancosPlayers.add(game.brancos_captain);
    if (game.pretos_captain) pretosPlayers.add(game.pretos_captain);

    const matches = await prisma.tournament_mocamfe.findMany({
        where: {
            cup_id: cup.id,
            winner_id: null,
            OR: [{
                AND: [
                    { player_id: { in: [...brancosPlayers, ...pretosPlayers].map(BigInt) } },
                    { opponent_id: { in: [...brancosPlayers, ...pretosPlayers].map(BigInt) } },
                ],
            }],
        },
    });

    for (const match of matches) {
        const playerId = String(match.player_id);
        const opponentId = match.opponent_id ? String(match.opponent_id) : null;
        if (!opponentId) continue;

        const playerInBrancos = brancosPlayers.has(playerId);
        const opponentInBrancos = brancosPlayers.has(opponentId);
        if (playerInBrancos === opponentInBrancos) continue;

        if (game.brancos_score == null || game.pretos_score == null) continue;
        if (game.brancos_score === game.pretos_score) continue;

        const brancosWon = game.brancos_score > game.pretos_score;
        const winnerId: bigint = brancosWon
            ? (playerInBrancos ? match.player_id : match.opponent_id!)
            : (playerInBrancos ? match.opponent_id! : match.player_id);

        await prisma.tournament_mocamfe.update({
            where: { id: match.id },
            data: { winner_id: winnerId, game_id: game.id },
        });

        await advanceWinnerAfterMatch(cup.id, match.season, match.league_id, match, winnerId);
    }
}

export async function computeCupNotifications(leagueId: number) {
    const cup = await getActiveCup(leagueId);
    if (!cup) {
        return { forcedCaptainPairs: [] as any[], absenceWarnings: [] as any[] };
    }

    const pendingMatches = await prisma.tournament_mocamfe.findMany({
        where: { cup_id: cup.id, winner_id: null, opponent_id: { not: null } },
    });

    if (pendingMatches.length === 0) {
        return { forcedCaptainPairs: [] as any[], absenceWarnings: [] as any[] };
    }

    const firstR1 = await prisma.tournament_mocamfe.findFirst({
        where: { cup_id: cup.id, round: 1 },
        orderBy: { created_at: 'asc' },
        select: { created_at: true },
    });
    const tournamentStart = firstR1?.created_at ?? new Date(0);

    const allBracketMatches = await prisma.tournament_mocamfe.findMany({
        where: { cup_id: cup.id },
        select: {
            round: true,
            position: true,
            winner_id: true,
            game_id: true,
            walkover: true,
            created_at: true,
        },
    });

    const games = await prisma.games.findMany({
        where: {
            league_id: leagueId,
            season: cup.season,
            ...(firstR1 ? { date: { gte: tournamentStart } } : {}),
        },
        orderBy: { date: 'asc' },
    });

    const bracketGameIds = allBracketMatches
        .map(m => m.game_id)
        .filter((id): id is number => id != null);
    const feederGameDates =
        bracketGameIds.length > 0
            ? await prisma.games.findMany({
                  where: { id: { in: bracketGameIds } },
                  select: { id: true, date: true },
              })
            : [];
    const gameDateById = new Map<number, Date>([
        ...games.map(g => [g.id, g.date] as const),
        ...feederGameDates.map(g => [g.id, g.date] as const),
    ]);

    const exemptions = await prisma.cup_absence_exemptions.findMany({
        where: { match_id: { in: pendingMatches.map(m => m.id) } },
    });

    const players = await prisma.players.findMany({
        where: { season: cup.season, league_id: leagueId },
    });
    const playerMap = new Map(players.map(p => [String(p.id), p.name]));

    type ForcedCaptainPair = {
        matchId: number;
        player1Id: string;
        player1Name: string;
        player2Id: string;
        player2Name: string;
        consecutiveSameTeamGames: number;
    };

    type AbsenceWarning = {
        matchId: number;
        playerId: string;
        playerName: string;
        opponentId: string;
        opponentName: string;
        consecutiveAbsences: number;
        hasExemption: boolean;
    };

    const forcedCaptainPairs: ForcedCaptainPair[] = [];
    const absenceWarnings: AbsenceWarning[] = [];

    for (const match of pendingMatches) {
        const playerId = String(match.player_id);
        const opponentId = match.opponent_id ? String(match.opponent_id) : null;
        if (!opponentId) continue;

        const pairingStart = getCupPairingStart(
            match,
            allBracketMatches,
            gameDateById,
            tournamentStart,
        );

        const consecutiveSameTeam = countConsecutiveSameTeamGames(
            games,
            playerId,
            opponentId,
            pairingStart,
        );

        let playerAbsences = 0;
        let opponentAbsences = 0;

        for (let i = games.length - 1; i >= 0; i--) {
            const game = games[i];
            if (game.date < pairingStart) continue;

            const brancosSet = new Set([
                ...(game.brancos_players as any[]).map(String),
                ...(game.brancos_captain ? [String(game.brancos_captain)] : []),
            ]);
            const pretosSet = new Set([
                ...(game.pretos_players as any[]).map(String),
                ...(game.pretos_captain ? [String(game.pretos_captain)] : []),
            ]);

            const allGamePlayers = new Set([...brancosSet, ...pretosSet]);
            const playerPresent = allGamePlayers.has(playerId);
            const opponentPresent = allGamePlayers.has(opponentId);

            if (!playerPresent) playerAbsences++;
            else playerAbsences = 0;

            if (!opponentPresent) opponentAbsences++;
            else opponentAbsences = 0;
        }

        if (consecutiveSameTeam >= 3) {
            forcedCaptainPairs.push({
                matchId: match.id,
                player1Id: playerId,
                player1Name: playerMap.get(playerId) ?? '?',
                player2Id: opponentId,
                player2Name: playerMap.get(opponentId) ?? '?',
                consecutiveSameTeamGames: consecutiveSameTeam,
            });
        }

        const matchExemptions = exemptions.filter(e => e.match_id === match.id);

        if (playerAbsences >= 3) {
            absenceWarnings.push({
                matchId: match.id,
                playerId,
                playerName: playerMap.get(playerId) ?? '?',
                opponentId,
                opponentName: playerMap.get(opponentId) ?? '?',
                consecutiveAbsences: playerAbsences,
                hasExemption: matchExemptions.some(e => String(e.player_id) === playerId),
            });
        }

        if (opponentAbsences >= 3) {
            absenceWarnings.push({
                matchId: match.id,
                playerId: opponentId,
                playerName: playerMap.get(opponentId) ?? '?',
                opponentId: playerId,
                opponentName: playerMap.get(playerId) ?? '?',
                consecutiveAbsences: opponentAbsences,
                hasExemption: matchExemptions.some(e => String(e.player_id) === opponentId),
            });
        }
    }

    return { forcedCaptainPairs, absenceWarnings };
}