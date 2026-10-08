import prisma from "./client";

export type TournamentMatch = {
    id: number;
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

export async function fetchTournamentMatches(season: number, leagueId: number) {
    return prisma.tournament_mocamfe.findMany({
        where: { season, league_id: leagueId },
        orderBy: [{ round: 'asc' }, { position: 'asc' }]
    });
}

export async function clearTournament(season: number, leagueId: number) {
    await prisma.tournament_mocamfe.deleteMany({ where: { season, league_id: leagueId } });
}

export async function createInitialBracket(playerIds: string[], season: number, leagueId: number) {
    await clearTournament(season, leagueId);

    const shuffled = [...playerIds].sort(() => Math.random() - 0.5);
    const n = shuffled.length;
    const totalSlots = Math.pow(2, Math.ceil(Math.log2(n)));
    const byeCount = totalSlots - n;

    // Players who get a BYE go directly to round 2
    // BYEs go to the last positions in round 1 (top-seeded skip)
    const byePlayers = shuffled.slice(0, byeCount);
    const r1Players = shuffled.slice(byeCount);

    const matches: {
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

    // Round 1 actual matches (the first positions)
    const actualR1Matches = r1Players.length / 2;
    for (let i = 0; i < r1Players.length; i += 2) {
        const position = Math.floor(i / 2) + 1;
        matches.push({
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

    // Round 1 BYE matches (positions after actual matches)
    // These are auto-won — the BYE player advances immediately
    for (let i = 0; i < byeCount; i++) {
        const position = actualR1Matches + i + 1;
        matches.push({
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

        // Also create the round 2 slot for this BYE player
        const r2Position = Math.ceil(position / 2);
        const existingR2 = matches.find(m => m.round === 2 && m.position === r2Position);
        if (!existingR2) {
            matches.push({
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
    season: number,
    leagueId: number,
    gameDate?: Date,
    gameId?: number,
): Promise<CupMatchPreview[]> {
    const brancosSet = new Set(brancosPlayerIds);
    const pretosSet = new Set(pretosPlayerIds);
    const allIds = [...brancosPlayerIds, ...pretosPlayerIds];

    if (allIds.length === 0) return [];

    // Check if the tournament existed at the time of the game
    if (gameDate) {
        const firstR1 = await prisma.tournament_mocamfe.findFirst({
            where: { season, league_id: leagueId, round: 1 },
            orderBy: { created_at: 'asc' },
            select: { created_at: true },
        });
        if (!firstR1 || gameDate < firstR1.created_at) return [];
    }

    const matches = await prisma.tournament_mocamfe.findMany({
        where: {
            season,
            league_id: leagueId,
            opponent_id: { not: null },
            OR: [
                // Pending matches where opponents are in this game
                {
                    winner_id: null,
                    AND: [
                        { player_id: { in: allIds.map(BigInt) } },
                        { opponent_id: { in: allIds.map(BigInt) } },
                    ]
                },
                // Already decided matches that were decided by THIS game
                ...(gameId ? [{ game_id: gameId }] : []),
            ]
        }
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

        // They must be on opposing teams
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
    season: number,
    leagueId: number,
    winnerId: bigint,
    fromRound: number,
    fromPosition: number,
) {
    const nextRound = fromRound + 1;
    const nextPosition = Math.ceil(fromPosition / 2);

    const existingNext = await prisma.tournament_mocamfe.findFirst({
        where: { season, league_id: leagueId, round: nextRound, position: nextPosition },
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

export async function revertCupDecisionsFromGame(gameId: number, season: number, leagueId: number) {
    const decided = await prisma.tournament_mocamfe.findMany({
        where: { game_id: gameId, season, league_id: leagueId },
        orderBy: { round: 'desc' },
    });

    for (const match of decided) {
        if (!match.winner_id) continue;
        await undoWinnerAdvancement(season, leagueId, match.winner_id, match.round, match.position);
        await prisma.tournament_mocamfe.update({
            where: { id: match.id },
            data: { winner_id: null, game_id: null },
        });
    }
}

async function advanceWinnerToNextRound(
    season: number,
    leagueId: number,
    match: { round: number; position: number },
    winnerId: bigint,
) {
    const nextRound = match.round + 1;
    const nextPosition = Math.ceil(match.position / 2);

    const existingNext = await prisma.tournament_mocamfe.findFirst({
        where: { season, league_id: leagueId, round: nextRound, position: nextPosition },
    });

    if (!existingNext) {
        await prisma.tournament_mocamfe.create({
            data: {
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

export async function updateMatchFromGame(gameId: number, season: number, leagueId: number) {
    const game = await prisma.games.findUnique({ where: { id: gameId } });
    if (!game) return null;

    const brancosPlayers = new Set((game.brancos_players as any[]).map(String));
    const pretosPlayers = new Set((game.pretos_players as any[]).map(String));
    if (game.brancos_captain) brancosPlayers.add(game.brancos_captain);
    if (game.pretos_captain) pretosPlayers.add(game.pretos_captain);

    const matches = await prisma.tournament_mocamfe.findMany({
        where: {
            season,
            league_id: leagueId,
            winner_id: null,
            OR: [{
                AND: [
                    { player_id: { in: [...brancosPlayers, ...pretosPlayers].map(BigInt) } },
                    { opponent_id: { in: [...brancosPlayers, ...pretosPlayers].map(BigInt) } }
                ]
            }]
        }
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

        await advanceWinnerToNextRound(season, leagueId, match, winnerId);
    }
}

// Cup notifications computation
export async function computeCupNotifications(season: number, leagueId: number) {
    const pendingMatches = await prisma.tournament_mocamfe.findMany({
        where: { season, league_id: leagueId, winner_id: null, opponent_id: { not: null } }
    });

    if (pendingMatches.length === 0) {
        return { forcedCaptainPairs: [] as any[], absenceWarnings: [] as any[] };
    }

    // Find when the tournament was created (earliest round 1 match)
    const firstR1 = await prisma.tournament_mocamfe.findFirst({
        where: { season, league_id: leagueId, round: 1 },
        orderBy: { created_at: 'asc' },
        select: { created_at: true },
    });
    const tournamentStart = firstR1?.created_at ?? new Date(0);

    const allBracketMatches = await prisma.tournament_mocamfe.findMany({
        where: { season, league_id: leagueId },
        select: {
            round: true,
            position: true,
            winner_id: true,
            game_id: true,
            walkover: true,
            created_at: true,
        },
    });

    // Only count games that happened after the tournament was created
    const games = await prisma.games.findMany({
        where: {
            season,
            league_id: leagueId,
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
        where: { match_id: { in: pendingMatches.map(m => m.id) } }
    });

    const players = await prisma.players.findMany({ where: { season, league_id: leagueId } });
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
