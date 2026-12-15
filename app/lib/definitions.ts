export const TEAM_SIZES = [7, 8] as const;
export type TeamSize = (typeof TEAM_SIZES)[number];

export type Player = {
    id: any
    name: string
    photo_url?: string | null
    points: number | null
    games: number | null
    wins: number | null
    losses: number | null
    draws: number | null
    goals_diff: number | null
    league_id?: number
    season?: number
}

export type Game = {
    id?: number
    date: Date
    brancos_score: number | null
    pretos_score: number | null
    goal_difference: number | null
    brancos_players: any
    pretos_players: any
    brancos_captain: string
    pretos_captain: string
    numero: number
    league_id?: number
    season?: number
}

export type User = {
    id: any
    user: string
    email: string
    password: string
}

export type League = {
    id: number
    name: string
    slug: string
    city: string
    current_season: number
    created_at: Date
}

export type AggregatedPlayer = {
    name: string
    points: number
    games: number
    wins: number
    losses: number
    draws: number
    goals_diff: number
    leagues: string[]
}
