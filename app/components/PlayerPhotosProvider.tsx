'use client'

import { createContext, useContext, useMemo } from 'react'

type PhotoMap = Record<string, string>

const PlayerPhotosContext = createContext<PhotoMap>({})

export function PlayerPhotosProvider({
    photos,
    children,
}: {
    photos: PhotoMap
    children: React.ReactNode
}) {
    const value = useMemo(() => photos, [photos])
    return (
        <PlayerPhotosContext.Provider value={value}>
            {children}
        </PlayerPhotosContext.Provider>
    )
}

export function usePlayerPhoto(name: string, leagueSlug?: string): string | undefined {
    const photos = useContext(PlayerPhotosContext)
    if (!leagueSlug) return undefined
    return photos[`${leagueSlug}::${name}`]
}

export function photoMapKey(leagueSlug: string, name: string) {
    return `${leagueSlug}::${name}`
}