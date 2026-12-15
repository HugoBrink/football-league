import prisma from './client'
import type { LinkedPlayer } from '@/types/next-auth'

export function normalizeEmail(email: string): string {
    return email.trim().toLowerCase()
}

export async function resolveLinkedPlayersByEmail(email: string): Promise<LinkedPlayer[]> {
    const normalized = normalizeEmail(email)
    const [leagues, rows] = await Promise.all([
        prisma.leagues.findMany({ select: { id: true, slug: true } }),
        prisma.players.findMany({
            where: { email: { equals: normalized, mode: 'insensitive' } },
            select: { name: true, league_id: true },
        }),
    ])
    const slugById = new Map(leagues.map(l => [l.id, l.slug]))
    const seen = new Set<string>()
    const linked: LinkedPlayer[] = []
    for (const row of rows) {
        const slug = slugById.get(row.league_id)
        if (!slug) continue
        const key = `${row.league_id}::${row.name}`
        if (seen.has(key)) continue
        seen.add(key)
        linked.push({ name: row.name, leagueId: row.league_id, leagueSlug: slug })
    }
    return linked
}

export async function isAdminEmail(email: string): Promise<boolean> {
    const normalized = normalizeEmail(email)
    const user = await prisma.users.findFirst({
        where: { email: { equals: normalized, mode: 'insensitive' } },
    })
    return !!user
}

export async function emailAllowedToSignIn(email: string): Promise<boolean> {
    if (await isAdminEmail(email)) return true
    const player = await prisma.players.findFirst({
        where: { email: { equals: normalizeEmail(email), mode: 'insensitive' } },
    })
    return !!player
}