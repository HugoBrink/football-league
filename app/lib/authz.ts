import type { Session } from 'next-auth'

export function isAdmin(session: Session | null | undefined): boolean {
    return session?.user?.role === 'admin'
}

export function isPlayer(session: Session | null | undefined): boolean {
    return session?.user?.role === 'player'
}

export function canManagePlayerProfile(
    session: Session | null | undefined,
    leagueId: number,
    playerName: string,
): boolean {
    if (isAdmin(session)) return true
    if (!isPlayer(session)) return false
    return (
        session?.user?.linkedPlayers?.some(
            p => p.leagueId === leagueId && p.name === playerName,
        ) ?? false
    )
}

export function requireAdmin(session: Session | null | undefined): asserts session is Session {
    if (!isAdmin(session)) throw new Error('Not authorized')
}

export function sessionEmail(session: Session | null | undefined): string | undefined {
    const email = session?.user?.email
    return email ? email.toLowerCase() : undefined
}

/** Jogador da sessão que participou neste jogo (para votação MVP). */
export function resolveSessionVoterForGame(
    session: Session | null | undefined,
    leagueId: number,
    participants: string[],
): { ok: true; voterName: string } | { ok: false; error: string } {
    if (!session?.user?.email) {
        return { ok: false, error: 'Tens de iniciar sessão para votar.' }
    }
    if (isAdmin(session)) {
        return {
            ok: false,
            error: 'O login admin não serve para votar. Sai da conta e entra com Google usando o Gmail associado ao teu perfil de jogador.',
        }
    }
    if (!isPlayer(session)) {
        return { ok: false, error: 'Conta não autorizada a votar.' }
    }
    const participantSet = new Set(participants)
    const matches = (session.user.linkedPlayers ?? []).filter(
        p => p.leagueId === leagueId && participantSet.has(p.name),
    )
    if (matches.length === 0) {
        return {
            ok: false,
            error: 'O teu Gmail não está ligado a um jogador neste jogo. Pede ao admin para associar o email no teu perfil.',
        }
    }
    return { ok: true, voterName: matches[0].name }
}