import prisma from './client'

export const DEFAULT_PLAYER_FEE_CENTS = 590

/** "5,90" | "5.90" → cêntimos */
export function parseFeeEurosInput(input: string | null | undefined): number {
    if (input == null || String(input).trim() === '') {
        throw new Error('Indica o valor do jogo');
    }
    const normalized = String(input).trim().replace(',', '.');
    const euros = Number(normalized);
    if (!Number.isFinite(euros) || euros < 0 || euros > 999) {
        throw new Error('Valor inválido');
    }
    return Math.round(euros * 100);
}

export function formatFeeEuros(cents: number): string {
    return `${(cents / 100).toFixed(2).replace('.', ',')}€`
}

export function centsToEurosInputValue(cents: number): string {
    return (cents / 100).toFixed(2).replace('.', ',')
}

export function resolvePlayerFeeCents(
    game: { player_fee_cents: number | null },
    league: { default_player_fee_cents: number },
): number {
    return game.player_fee_cents ?? league.default_player_fee_cents ?? DEFAULT_PLAYER_FEE_CENTS
}

export async function resolvePlayerFeeCentsForGameId(gameId: number): Promise<number> {
    const game = await prisma.games.findUnique({
        where: { id: gameId },
        select: { player_fee_cents: true, league_id: true },
    })
    if (!game) return DEFAULT_PLAYER_FEE_CENTS
    const league = await prisma.leagues.findUnique({
        where: { id: game.league_id },
        select: { default_player_fee_cents: true },
    })
    return resolvePlayerFeeCents(game, league ?? { default_player_fee_cents: DEFAULT_PLAYER_FEE_CENTS })
}