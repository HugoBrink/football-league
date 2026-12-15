import type { DefaultSession } from 'next-auth'

export type LinkedPlayer = {
    name: string
    leagueId: number
    leagueSlug: string
}

declare module 'next-auth' {
    interface User {
        role?: 'admin' | 'player'
        linkedPlayers?: LinkedPlayer[]
    }

    interface Session {
        user: DefaultSession['user'] & {
            role: 'admin' | 'player'
            linkedPlayers?: LinkedPlayer[]
        }
    }
}

declare module 'next-auth/jwt' {
    interface JWT {
        role?: 'admin' | 'player'
        linkedPlayers?: LinkedPlayer[]
    }
}