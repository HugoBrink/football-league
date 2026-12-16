'use server'

import { auth, signIn } from "@/auth";
import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { z } from "zod";
import { getWinningAndLosingTeams } from "../helpers/functions";
import prisma from "./client";
import { Game, TEAM_SIZES } from "./definitions";
import { advanceWinnerAfterMatch, revertCupDecisionsFromGame, updateMatchFromGame } from "./tournament";
import { canManagePlayerProfile, requireAdmin, resolveVoteSubmission } from "./authz";
import { normalizeEmail } from "./playerAuth";
import { fetchGameParticipantsForVoting } from "./data";
import { parseFeeEurosInput } from "./playerFee";

const allowedTeamSizes = new Set<number>(TEAM_SIZES);

function refineTeamSizes(
    data: {
        brancos_players: string[];
        pretos_players: string[];
    },
    ctx: z.RefinementCtx,
) {
    const brancosTotal = data.brancos_players.length + 1;
    const pretosTotal = data.pretos_players.length + 1;
    if (brancosTotal !== pretosTotal) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Brancos e Pretos devem ter o mesmo número de jogadores',
        });
    }
    if (!allowedTeamSizes.has(brancosTotal) || !allowedTeamSizes.has(pretosTotal)) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Cada equipa deve ter 7 ou 8 jogadores (capitão incluído)',
        });
    }
}

const gameSchemaObject = z.object({
    date: z.coerce.date(),
    brancos_score: z.coerce.number().nullable(),
    pretos_score: z.coerce.number().nullable(),
    goal_difference: z.number().nullable(),
    brancos_captain: z.string(),
    brancos_players: z.array(z.string()),
    pretos_captain: z.string(),
    pretos_players: z.array(z.string()),
    numero: z.number().optional(),
    tournament_match_id: z.number().optional(),
});

const CreateGame = gameSchemaObject.omit({ numero: true }).superRefine(refineTeamSizes);
const gameSchema = gameSchemaObject.superRefine(refineTeamSizes);

/** Fields validated in the form but not stored on `games`. */
function toGameDbData(data: z.infer<typeof gameSchemaObject>, playerFeeCents?: number | null) {
    const {
        date,
        brancos_score,
        pretos_score,
        goal_difference,
        brancos_captain,
        brancos_players,
        pretos_captain,
        pretos_players,
    } = data;
    return {
        date,
        brancos_score,
        pretos_score,
        goal_difference,
        brancos_captain,
        brancos_players,
        pretos_captain,
        pretos_players,
        ...(playerFeeCents !== undefined ? { player_fee_cents: playerFeeCents } : {}),
    };
}

function parseOptionalPlayerFeeFromForm(formData: FormData): number | null {
    const raw = formData.get('player-fee-euros');
    if (raw == null || String(raw).trim() === '') return null;
    return parseFeeEurosInput(String(raw));
}

async function batchUpdatePlayers(
    playerIds: string[],
    { games = 1, wins = 0, losses = 0, draws = 0, points = 0, goalsDiff = 0 }
) {
    const playerIdsBigInt = playerIds.map(id => BigInt(id));
    return prisma.players.updateMany({
        where: { id: { in: playerIdsBigInt } },
        data: {
            games: { increment: games },
            wins: { increment: wins },
            losses: { increment: losses },
            draws: { increment: draws },
            points: { increment: points },
            goals_diff: { increment: goalsDiff }
        }
    });
}

export async function createPlayer(leagueSlug: string, formData: FormData) {
    const league = await prisma.leagues.findUnique({ where: { slug: leagueSlug } });
    if (!league) throw new Error('League not found');
    const name = formData.get('name') as string;
    await prisma.players.create({ data: { name, season: league.current_season, league_id: league.id } });
    redirect(`/dashboard/${leagueSlug}/players/create`);
}

export async function createPlayerInline(leagueSlug: string, name: string): Promise<{ id: string; name: string }> {
    const league = await prisma.leagues.findUnique({ where: { slug: leagueSlug } });
    if (!league) throw new Error('League not found');
    const player = await prisma.players.create({ data: { name, season: league.current_season, league_id: league.id } });
    revalidatePath(`/dashboard/${leagueSlug}`);
    return { id: String(player.id), name: player.name };
}

export async function importPlayerFromOtherLeague(leagueSlug: string, playerName: string) {
    const league = await prisma.leagues.findUnique({ where: { slug: leagueSlug } });
    if (!league) throw new Error('League not found');

    const existing = await prisma.players.findFirst({
        where: { name: playerName, season: league.current_season, league_id: league.id }
    });
    if (existing) throw new Error('Player already exists in this league');

    await prisma.players.create({
        data: { name: playerName, season: league.current_season, league_id: league.id, points: 0, games: 0, wins: 0, losses: 0, draws: 0, goals_diff: 0 }
    });

    revalidatePath(`/dashboard/${leagueSlug}`);
    revalidatePath(`/dashboard/${leagueSlug}/players/create`);
}

export async function deletePlayer(id: string) {
    return prisma.players.delete({ where: { id: BigInt(id) } });
}

export async function renamePlayer(leagueId: number, oldName: string, newName: string) {
    const authSession = await auth();
    if (!canManagePlayerProfile(authSession, leagueId, oldName)) {
        throw new Error('Não tens permissão para alterar este nome');
    }

    const trimmed = newName.trim();
    if (!trimmed) throw new Error('O nome não pode estar vazio');

    if (trimmed !== oldName) {
        const conflict = await prisma.players.findFirst({
            where: {
                league_id: leagueId,
                name: { equals: trimmed, mode: 'insensitive' },
                NOT: { name: oldName },
            },
        });
        if (conflict) throw new Error('Já existe um jogador com este nome nesta liga');
    }

    // Update all player rows with this name in this league (across seasons)
    await prisma.players.updateMany({
        where: { name: oldName, league_id: leagueId },
        data: { name: trimmed },
    });

    // Update vote records
    await prisma.$executeRaw`UPDATE game_votes SET voter_name = ${trimmed} WHERE voter_name = ${oldName} AND game_id IN (SELECT id FROM games WHERE league_id = ${leagueId})`;
    await prisma.$executeRaw`UPDATE game_votes SET best_player = ${trimmed} WHERE best_player = ${oldName} AND game_id IN (SELECT id FROM games WHERE league_id = ${leagueId})`;
    await prisma.$executeRaw`UPDATE game_votes SET disruptor = ${trimmed} WHERE disruptor = ${oldName} AND game_id IN (SELECT id FROM games WHERE league_id = ${leagueId})`;
    await prisma.$executeRaw`UPDATE game_votes SET wall = ${trimmed} WHERE wall = ${oldName} AND game_id IN (SELECT id FROM games WHERE league_id = ${leagueId})`;
    await prisma.$executeRaw`UPDATE game_votes SET best_goal = ${trimmed} WHERE best_goal = ${oldName} AND game_id IN (SELECT id FROM games WHERE league_id = ${leagueId})`;

    revalidatePath('/players');
    revalidatePath('/dashboard');
    revalidatePath(`/players/${encodeURIComponent(trimmed)}`);
}

const PHOTO_MAX_BYTES = 3 * 1024 * 1024;
const PHOTO_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif']);

export async function updatePlayerPhoto(leagueId: number, playerName: string, formData: FormData) {
    const authSession = await auth();
    if (!canManagePlayerProfile(authSession, leagueId, playerName)) {
        throw new Error('Não tens permissão para alterar esta foto');
    }

    const remove = formData.get('remove') === 'true';
    const externalUrl = (formData.get('photo_url') as string | null)?.trim();
    const file = formData.get('photo') as File | null;

    let photoUrl: string | null = null;

    if (remove) {
        photoUrl = null;
    } else if (file && file.size > 0) {
        if (file.size > PHOTO_MAX_BYTES) throw new Error('Imagem demasiado grande (máx. 3 MB)');
        const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
        if (!PHOTO_EXTENSIONS.has(ext)) throw new Error('Formato inválido (jpg, png, webp, gif)');
        const safeName = playerName.replace(/[^a-zA-Z0-9\u00C0-\u024F_-]/g, '_').slice(0, 80);
        const filename = `${leagueId}-${safeName}.${ext}`;
        const dir = path.join(process.cwd(), 'public/uploads/players');
        await mkdir(dir, { recursive: true });
        const buffer = Buffer.from(await file.arrayBuffer());
        await writeFile(path.join(dir, filename), buffer);
        photoUrl = `/uploads/players/${filename}`;
    } else if (externalUrl) {
        photoUrl = externalUrl;
    } else {
        return;
    }

    await prisma.players.updateMany({
        where: { name: playerName, league_id: leagueId },
        data: { photo_url: photoUrl },
    });

    revalidatePath('/players');
    revalidatePath('/dashboard');
    revalidatePath(`/players/${encodeURIComponent(playerName)}`);
}

export async function updatePlayerEmail(leagueId: number, playerName: string, rawEmail: string) {
    const authSession = await auth();
    requireAdmin(authSession);

    const trimmed = rawEmail.trim();
    const email = trimmed ? normalizeEmail(trimmed) : null;

    if (email) {
        const conflict = await prisma.players.findFirst({
            where: {
                league_id: leagueId,
                email: { equals: email, mode: 'insensitive' },
                NOT: { name: playerName },
            },
        });
        if (conflict) {
            throw new Error('Este email já está associado a outro jogador nesta liga');
        }
    }

    await prisma.players.updateMany({
        where: { name: playerName, league_id: leagueId },
        data: { email },
    });

    revalidatePath(`/players/${encodeURIComponent(playerName)}`);
}

export async function updateGamePlayerFee(
    gameId: number,
    leagueSlug: string,
    feeEurosInput: string,
): Promise<{ success: boolean; error?: string }> {
    const authSession = await auth();
    requireAdmin(authSession);

    try {
        const cents = parseFeeEurosInput(feeEurosInput);
        const game = await prisma.games.update({
            where: { id: gameId },
            data: { player_fee_cents: cents },
            select: { numero: true },
        });
        revalidatePath(`/dashboard/${leagueSlug}/games/${gameId}`);
        revalidatePath(`/vote/${game.numero}`);
        return { success: true };
    } catch (e) {
        return { success: false, error: e instanceof Error ? e.message : 'Erro ao guardar valor' };
    }
}

export async function updateLeagueDefaultPlayerFee(
    leagueSlug: string,
    feeEurosInput: string,
): Promise<{ success: boolean; error?: string }> {
    const authSession = await auth();
    requireAdmin(authSession);

    try {
        const cents = parseFeeEurosInput(feeEurosInput);
        await prisma.leagues.update({
            where: { slug: leagueSlug },
            data: { default_player_fee_cents: cents },
        });
        revalidatePath(`/dashboard/${leagueSlug}`);
        return { success: true };
    } catch (e) {
        return { success: false, error: e instanceof Error ? e.message : 'Erro ao guardar valor' };
    }
}

export async function adminMarkPaid(gameId: number, playerName: string) {
    const authSession = await auth();
    requireAdmin(authSession);

    // Upsert: if vote exists, mark paid; if not, create a minimal record
    const existing = await prisma.game_votes.findUnique({
        where: { game_id_voter_name: { game_id: gameId, voter_name: playerName } },
    });

    if (existing) {
        await prisma.game_votes.update({
            where: { game_id_voter_name: { game_id: gameId, voter_name: playerName } },
            data: { has_paid: !existing.has_paid },
        });
    } else {
        // Create a payment-only record (no votes)
        await prisma.game_votes.create({
            data: {
                game_id: gameId,
                voter_name: playerName,
                best_player: '',
                disruptor: '',
                wall: '',
                has_paid: true,
            },
        });
    }

    revalidatePath('/dashboard');
}

export async function createGame(leagueSlug: string, formData: FormData): Promise<void> {
    const league = await prisma.leagues.findUnique({ where: { slug: leagueSlug } });
    if (!league) throw new Error('League not found');

    const noResult = formData.get('no-result') === '1';
    const bScore = noResult ? null : Number(formData.get('brancos-score'));
    const pScore = noResult ? null : Number(formData.get('pretos-score'));

    const rawFormData = {
        date: formData.get('date'),
        brancos_score: bScore,
        pretos_score: pScore,
        goal_difference: bScore != null && pScore != null ? bScore - pScore : null,
        brancos_captain: formData.get('captain-brancos'),
        brancos_players: formData.getAll('players-brancos[]'),
        pretos_captain: formData.get('captain-pretos'),
        pretos_players: formData.getAll('players-pretos[]'),
        tournament_match_id: formData.get('tournament-match-id') ? Number(formData.get('tournament-match-id')) : undefined
    };

    const parsedFormData = CreateGame.safeParse(rawFormData);

    if (!parsedFormData.success) {
        console.log(parsedFormData.error.flatten().fieldErrors);
        return;
    }

    const hasResult = parsedFormData.data.brancos_score != null && parsedFormData.data.pretos_score != null;

    // Only update player stats if there's a result
    if (hasResult) {
        const goal_difference = parsedFormData.data.goal_difference!;
        const { winningTeam, losingTeam, isDraw } = getWinningAndLosingTeams(parsedFormData.data as Game);
        const absGoalDifference = Math.abs(goal_difference);

        if (isDraw) {
            await Promise.all([
                batchUpdatePlayers(winningTeam, { draws: 1, points: 2, goalsDiff: 0 }),
                batchUpdatePlayers(losingTeam, { draws: 1, points: 2, goalsDiff: 0 })
            ]);
        } else {
            await Promise.all([
                batchUpdatePlayers(winningTeam, { wins: 1, points: 3, goalsDiff: absGoalDifference }),
                batchUpdatePlayers(losingTeam, { losses: 1, points: 1, goalsDiff: -absGoalDifference })
            ]);
        }
    }

    let playerFeeCents: number | null;
    try {
        playerFeeCents = parseOptionalPlayerFeeFromForm(formData) ?? league.default_player_fee_cents;
    } catch (e) {
        console.error(e);
        return;
    }

    const game = await prisma.games.create({
        data: {
            ...toGameDbData(parsedFormData.data, playerFeeCents),
            season: league.current_season,
            league_id: league.id,
        },
    });

    const isDraw =
        hasResult &&
        parsedFormData.data.brancos_score === parsedFormData.data.pretos_score;

    if (game.id && hasResult && !isDraw) {
        await updateMatchFromGame(game.id, league.id);
    }

    // Only open voting if the game has a result
    if (hasResult) {
        await prisma.voting_sessions.updateMany({
            where: { league_id: league.id, is_open: true },
            data: { is_open: false, closed_at: new Date() },
        });
        await prisma.voting_sessions.create({
            data: { game_id: game.id, league_id: league.id, is_open: true },
        });
    }

    revalidatePath(`/dashboard/${leagueSlug}`);
    revalidatePath(`/dashboard/${leagueSlug}/tournament`);
    redirect(`/dashboard/${leagueSlug}/games/${game.id}`);
}

export async function deleteGame(leagueSlug: string, game: Game) {
    const session = await auth();
    requireAdmin(session);

    const league = await prisma.leagues.findUnique({ where: { slug: leagueSlug } });
    if (!league) throw new Error('League not found');
    if (game.id == null) throw new Error('Game not found');

    // Only revert player stats if the game had a result
    if (game.brancos_score != null && game.pretos_score != null) {
        const { winningTeam, losingTeam, isDraw } = getWinningAndLosingTeams(game);
        const absGoalDifference = Math.abs(game.goal_difference ?? 0);

        if (isDraw) {
            await Promise.all([
                batchUpdatePlayers(winningTeam, { games: -1, draws: -1, points: -2, goalsDiff: 0 }),
                batchUpdatePlayers(losingTeam, { games: -1, draws: -1, points: -2, goalsDiff: 0 })
            ]);
        } else {
            await Promise.all([
                batchUpdatePlayers(winningTeam, { games: -1, wins: -1, points: -3, goalsDiff: -absGoalDifference }),
                batchUpdatePlayers(losingTeam, { games: -1, losses: -1, points: -1, goalsDiff: absGoalDifference })
            ]);
        }
    }

    await revertCupDecisionsFromGame(game.id, league.id);

    // Clean up voting data and comments for this game
    await prisma.game_votes.deleteMany({ where: { game_id: game.id } });
    await prisma.voting_sessions.deleteMany({ where: { game_id: game.id } });
    await prisma.game_comments.deleteMany({ where: { game_id: game.id } });

    await prisma.games.delete({ where: { id: game.id } });
    revalidatePath(`/dashboard/${leagueSlug}/tournament`);
    redirect(`/dashboard/${leagueSlug}/games`);
}

export async function updateGame(leagueSlug: string, game: Game, formData: FormData) {
    const league = await prisma.leagues.findUnique({ where: { slug: leagueSlug } });
    if (!league) throw new Error('League not found');

    // Revert old stats if the game had a result
    if (game.brancos_score != null && game.pretos_score != null) {
        const { winningTeam, losingTeam, isDraw } = getWinningAndLosingTeams(game);
        const absGoalDifference = Math.abs(game.goal_difference ?? 0);

        if (isDraw) {
            await Promise.all([
                batchUpdatePlayers(winningTeam, { games: -1, draws: -1, points: -2, goalsDiff: 0 }),
                batchUpdatePlayers(losingTeam, { games: -1, draws: -1, points: -2, goalsDiff: 0 })
            ]);
        } else {
            await Promise.all([
                batchUpdatePlayers(winningTeam, { games: -1, wins: -1, points: -3, goalsDiff: -absGoalDifference }),
                batchUpdatePlayers(losingTeam, { games: -1, losses: -1, points: -1, goalsDiff: absGoalDifference })
            ]);
        }
    }

    const noResult = formData.get('no-result') === '1';
    const bScore = noResult ? null : Number(formData.get('brancos-score'));
    const pScore = noResult ? null : Number(formData.get('pretos-score'));

    const rawFormData = {
        date: formData.get('date'),
        brancos_score: bScore,
        pretos_score: pScore,
        goal_difference: bScore != null && pScore != null ? bScore - pScore : null,
        brancos_captain: formData.get('captain-brancos'),
        brancos_players: formData.getAll('players-brancos[]'),
        pretos_captain: formData.get('captain-pretos'),
        pretos_players: formData.getAll('players-pretos[]'),
        tournament_match_id: formData.get('tournament-match-id') ? Number(formData.get('tournament-match-id')) : undefined
    };
    const parsedFormData = gameSchema.safeParse(rawFormData);

    if (!parsedFormData.success) {
        console.log(parsedFormData.error.flatten().fieldErrors);
        return;
    }

    const hasNewResult = parsedFormData.data.brancos_score != null && parsedFormData.data.pretos_score != null;

    if (hasNewResult) {
        const { winningTeam: winningTeamUpdated, losingTeam: losingTeamUpdated, isDraw: isDrawUpdated } = getWinningAndLosingTeams(parsedFormData.data as Game);
        const absGoalDifferenceUpdated = Math.abs(parsedFormData.data.goal_difference ?? 0);

        if (isDrawUpdated) {
            await Promise.all([
                batchUpdatePlayers(winningTeamUpdated, { games: 1, draws: 1, points: 2, goalsDiff: 0 }),
                batchUpdatePlayers(losingTeamUpdated, { games: 1, draws: 1, points: 2, goalsDiff: 0 })
            ]);
        } else {
            await Promise.all([
                batchUpdatePlayers(winningTeamUpdated, { games: 1, wins: 1, points: 3, goalsDiff: absGoalDifferenceUpdated }),
                batchUpdatePlayers(losingTeamUpdated, { games: 1, losses: 1, points: 1, goalsDiff: -absGoalDifferenceUpdated })
            ]);
        }
    }

    if (game.id == null) throw new Error('Game not found');

    await revertCupDecisionsFromGame(game.id, league.id);

    let playerFeeCents: number | null | undefined = undefined;
    try {
        const parsedFee = parseOptionalPlayerFeeFromForm(formData);
        if (parsedFee !== null) playerFeeCents = parsedFee;
    } catch (e) {
        console.error(e);
        return;
    }

    const updatedGame = await prisma.games.update({
        where: { id: game.id },
        data: toGameDbData(parsedFormData.data, playerFeeCents),
    });

    const isDrawNew =
        hasNewResult &&
        parsedFormData.data.brancos_score === parsedFormData.data.pretos_score;

    if (updatedGame.id && hasNewResult && !isDrawNew) {
        await updateMatchFromGame(updatedGame.id, league.id);
    }

    revalidatePath(`/dashboard/${leagueSlug}/games`);
    revalidatePath(`/dashboard/${leagueSlug}/tournament`);
    redirect(`/dashboard/${leagueSlug}/games/${game.id}`);
}

// Season management
export async function startNewSeason(leagueSlug: string) {
    const session = await auth();
    requireAdmin(session);

    const league = await prisma.leagues.findUnique({ where: { slug: leagueSlug } });
    if (!league) throw new Error('League not found');

    const currentPlayers = await prisma.players.findMany({
        where: { season: league.current_season, league_id: league.id }
    });

    const newSeason = league.current_season + 1;

    await prisma.players.createMany({
        data: currentPlayers.map(p => ({
            name: p.name,
            email: p.email,
            photo_url: p.photo_url,
            season: newSeason,
            league_id: league.id,
            points: 0, games: 0, wins: 0, losses: 0, draws: 0, goals_diff: 0
        }))
    });

    await prisma.leagues.update({
        where: { slug: leagueSlug },
        data: { current_season: newSeason }
    });

    revalidatePath(`/dashboard/${leagueSlug}`);
    redirect(`/dashboard/${leagueSlug}`);
}

// Force a match result (admin picks winner manually)
export async function forceMatchResult(matchId: number, winnerId: bigint, reason: string) {
    const session = await auth();
    requireAdmin(session);

    const match = await prisma.tournament_mocamfe.findUnique({ where: { id: matchId } });
    if (!match) throw new Error('Match not found');
    if (match.winner_id) throw new Error('Match already has a winner');

    if (!match.cup_id) throw new Error('Match has no cup');

    await prisma.tournament_mocamfe.update({
        where: { id: matchId },
        data: { winner_id: winnerId, walkover: true, walkover_reason: reason }
    });

    await advanceWinnerAfterMatch(
        match.cup_id,
        match.season,
        match.league_id,
        { round: match.round, position: match.position },
        winnerId,
    );

    revalidatePath('/dashboard');
}

// Cup admin actions
export async function confirmWalkover(matchId: number, eliminatedPlayerId: bigint, reason?: string) {
    const session = await auth();
    requireAdmin(session);

    const match = await prisma.tournament_mocamfe.findUnique({ where: { id: matchId } });
    if (!match) throw new Error('Match not found');

    const winnerId = match.player_id === eliminatedPlayerId ? match.opponent_id : match.player_id;

    if (!match.cup_id) throw new Error('Match has no cup');

    await prisma.tournament_mocamfe.update({
        where: { id: matchId },
        data: { winner_id: winnerId, walkover: true, walkover_reason: reason ?? 'Ausencia' }
    });

    if (winnerId) {
        await advanceWinnerAfterMatch(
            match.cup_id,
            match.season,
            match.league_id,
            { round: match.round, position: match.position },
            winnerId,
        );
    }

    revalidatePath('/dashboard');
}

export async function grantAbsenceExemption(matchId: number, playerId: bigint, reason: string) {
    const session = await auth();
    requireAdmin(session);

    await prisma.cup_absence_exemptions.create({
        data: { match_id: matchId, player_id: playerId, reason, granted_by: BigInt(1) }
    });

    revalidatePath('/dashboard');
}

function safeRedirectPath(path: string | null | undefined): string {
  if (path && path.startsWith('/') && !path.startsWith('//')) return path;
  return '/dashboard';
}

export async function authenticate(
  prevState: string | undefined,
  formData: FormData,
) {
  try {
    const redirectTo = safeRedirectPath(formData.get('callbackUrl')?.toString());
    await signIn('credentials', { ...Object.fromEntries(formData), redirectTo });
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case 'CredentialsSignin':
          return 'Credenciais inválidas.';
        default:
          return 'Algo correu mal. Tenta outra vez.';
      }
    }
    throw error;
  }
}

export async function signInWithGoogle(redirectTo?: string) {
  await signIn('google', { redirectTo: safeRedirectPath(redirectTo) });
}

// ---------------------------------------------------------------------------
// MVP Voting
// ---------------------------------------------------------------------------

const voteSchema = z.object({
    gameId: z.number(),
    voterName: z.string().optional(),
    bestPlayer: z.string().nullable(),
    disruptor: z.string().nullable(),
    wall: z.string().nullable(),
    bestGoal: z.string().nullable(),
    hasPaid: z.boolean().optional(),
});

function voteRecordHasBallots(v: {
    best_player: string | null;
    disruptor: string | null;
    wall: string | null;
    best_goal: string | null;
}): boolean {
    return !!(v.best_player || v.disruptor || v.wall || v.best_goal);
}

export async function submitVote(data: {
    gameId: number;
    voterName?: string;
    bestPlayer: string | null;
    disruptor: string | null;
    wall: string | null;
    bestGoal: string | null;
    hasPaid?: boolean;
}): Promise<{ success: boolean; error?: string }> {
    const parsed = voteSchema.safeParse(data);
    if (!parsed.success) return { success: false, error: 'Dados inválidos.' };

    const { gameId, voterName: claimedVoterName, bestPlayer, disruptor, wall, bestGoal, hasPaid } = parsed.data;

    const authSession = await auth();
    const game = await prisma.games.findUnique({
        where: { id: gameId },
        select: { league_id: true },
    });
    if (!game) return { success: false, error: 'Jogo não encontrado.' };

    const participants = await fetchGameParticipantsForVoting(gameId);
    const resolved = resolveVoteSubmission(authSession, game.league_id, participants, claimedVoterName);
    if (!resolved.ok) return { success: false, error: resolved.error };
    const voterName = resolved.voterName;

    const votingSession = await prisma.voting_sessions.findUnique({ where: { game_id: gameId } });
    if (!votingSession || !votingSession.is_open) {
        return { success: false, error: 'A votação para este jogo está fechada.' };
    }

    const existing = await prisma.game_votes.findUnique({
        where: { game_id_voter_name: { game_id: gameId, voter_name: voterName } },
    });
    if (existing && voteRecordHasBallots(existing)) {
        return { success: false, error: 'Já votaste neste jogo.' };
    }

    const selfVote = [bestPlayer, disruptor, wall, bestGoal].some(v => v && v === voterName);
    if (selfVote) {
        return { success: false, error: 'Não podes votar em ti próprio.' };
    }

    const votePayload = {
        best_player: bestPlayer,
        disruptor,
        wall,
        best_goal: bestGoal,
        has_paid: hasPaid ?? existing?.has_paid ?? false,
    };

    if (existing) {
        await prisma.game_votes.update({
            where: { game_id_voter_name: { game_id: gameId, voter_name: voterName } },
            data: votePayload,
        });
    } else {
        await prisma.game_votes.create({
            data: { game_id: gameId, voter_name: voterName, ...votePayload },
        });
    }

    return { success: true };
}

export async function markPaid(gameId: number, voterName: string): Promise<{ success: boolean; error?: string }> {
    const existing = await prisma.game_votes.findUnique({
        where: { game_id_voter_name: { game_id: gameId, voter_name: voterName } },
    });
    if (!existing) return { success: false, error: 'Voto não encontrado.' };

    await prisma.game_votes.update({
        where: { game_id_voter_name: { game_id: gameId, voter_name: voterName } },
        data: { has_paid: true },
    });

    return { success: true };
}

export async function closeVoting(gameId: number) {
    const authSession = await auth();
    requireAdmin(authSession);

    await prisma.voting_sessions.update({
        where: { game_id: gameId },
        data: { is_open: false, closed_at: new Date() },
    });

    revalidatePath('/dashboard');
}

export async function openVoting(gameId: number, leagueId: number) {
    const authSession = await auth();
    requireAdmin(authSession);

    const existing = await prisma.voting_sessions.findUnique({ where: { game_id: gameId } });
    if (existing) {
        await prisma.voting_sessions.update({
            where: { game_id: gameId },
            data: { is_open: true, closed_at: null },
        });
    } else {
        await prisma.voting_sessions.create({
            data: { game_id: gameId, league_id: leagueId, is_open: true },
        });
    }

    revalidatePath('/dashboard');
}

export async function addResultToGame(leagueSlug: string, gameId: number, brancosScore: number, pretosScore: number) {
    const authSession = await auth();
    requireAdmin(authSession);

    const league = await prisma.leagues.findUnique({ where: { slug: leagueSlug } });
    if (!league) throw new Error('League not found');

    const game = await prisma.games.findUnique({ where: { id: gameId } });
    if (!game) throw new Error('Game not found');
    if (game.brancos_score != null) throw new Error('Game already has a result');

    const goalDifference = brancosScore - pretosScore;
    const updatedGame = { ...game, brancos_score: brancosScore, pretos_score: pretosScore, goal_difference: goalDifference } as Game;

    const { winningTeam, losingTeam, isDraw } = getWinningAndLosingTeams(updatedGame);
    const absGoalDifference = Math.abs(goalDifference);

    if (isDraw) {
        await Promise.all([
            batchUpdatePlayers(winningTeam, { draws: 1, points: 2, goalsDiff: 0 }),
            batchUpdatePlayers(losingTeam, { draws: 1, points: 2, goalsDiff: 0 })
        ]);
    } else {
        await Promise.all([
            batchUpdatePlayers(winningTeam, { wins: 1, points: 3, goalsDiff: absGoalDifference }),
            batchUpdatePlayers(losingTeam, { losses: 1, points: 1, goalsDiff: -absGoalDifference })
        ]);
    }

    await prisma.games.update({
        where: { id: gameId },
        data: { brancos_score: brancosScore, pretos_score: pretosScore, goal_difference: goalDifference }
    });

    if (!isDraw) {
        await updateMatchFromGame(gameId, league.id);
    }

    // Now that we have a result, close any open voting and open for this game
    await prisma.voting_sessions.updateMany({
        where: { league_id: league.id, is_open: true },
        data: { is_open: false, closed_at: new Date() },
    });
    await prisma.voting_sessions.create({
        data: { game_id: gameId, league_id: league.id, is_open: true },
    });

    revalidatePath(`/dashboard/${leagueSlug}`);
    revalidatePath(`/dashboard/${leagueSlug}/tournament`);
}

// ── Elo Suggestions ──────────────────────────────────────────────────────────

let lastSuggestionAt = 0;

export async function submitEloSuggestion(author: string | null, message: string) {
    const trimmedMessage = message.trim().slice(0, 1000);
    const trimmedAuthor = author?.trim().slice(0, 50) || null;

    if (!trimmedMessage) throw new Error('Mensagem não pode estar vazia');

    // Rate limit: 1 suggestion per 15s globally
    if (Date.now() - lastSuggestionAt < 15_000) {
        throw new Error('Espera uns segundos antes de enviar outra sugestão.');
    }

    await prisma.elo_suggestions.create({
        data: {
            author: trimmedAuthor,
            message: trimmedMessage,
        },
    });

    lastSuggestionAt = Date.now();
    revalidatePath('/players/elo');
}

export async function deleteEloSuggestion(id: number) {
    const session = await auth();
    requireAdmin(session);

    await prisma.elo_suggestions.delete({ where: { id } });
    revalidatePath('/players/elo');
}

// ── Game Comments ────────────────────────────────────────────────────────────

const commentCooldowns = new Map<string, number>();

export async function submitGameComment(gameId: number, author: string, message: string) {
    const trimmedAuthor = author.trim().slice(0, 50);
    const trimmedMessage = message.trim().slice(0, 500);

    if (!trimmedAuthor) throw new Error('Nome não pode estar vazio');
    if (!trimmedMessage) throw new Error('Comentário não pode estar vazio');

    // Rate limit: 1 comment per 10s per author+game
    const key = `${gameId}:${trimmedAuthor.toLowerCase()}`;
    const last = commentCooldowns.get(key) ?? 0;
    if (Date.now() - last < 10_000) {
        throw new Error('Espera uns segundos antes de comentar novamente.');
    }

    // Verify game exists
    const game = await prisma.games.findUnique({ where: { id: gameId }, select: { id: true } });
    if (!game) throw new Error('Jogo não encontrado');

    await prisma.game_comments.create({
        data: {
            game_id: gameId,
            author: trimmedAuthor,
            message: trimmedMessage,
        },
    });

    commentCooldowns.set(key, Date.now());
    revalidatePath('/dashboard');
}

export async function deleteGameComment(id: number) {
    const session = await auth();
    requireAdmin(session);

    await prisma.game_comments.delete({ where: { id } });
    revalidatePath('/dashboard');
}
