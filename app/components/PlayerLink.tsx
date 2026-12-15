'use client'

import Link from 'next/link'
import PlayerAvatar from './PlayerAvatar'
import { usePlayerPhoto } from './PlayerPhotosProvider'

type Props = {
    name: string
    leagueSlug?: string
    photoUrl?: string | null
    showAvatar?: boolean
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
    className?: string
}

export default function PlayerLink({
    name,
    leagueSlug,
    photoUrl: photoUrlProp,
    showAvatar = true,
    size = 'sm',
    className = '',
}: Props) {
    const fromContext = usePlayerPhoto(name, leagueSlug)
    const photoUrl = photoUrlProp ?? fromContext

    const href = leagueSlug
        ? `/players/${encodeURIComponent(name)}?league=${leagueSlug}`
        : `/players/${encodeURIComponent(name)}`

    if (name === 'BYE' || name === 'TBD' || name === '?') {
        return <span className={`text-muted ${className}`}>{name}</span>
    }

    return (
        <Link
            href={href}
            className={`inline-flex items-center gap-2 rounded-lg py-0.5 pr-1 -ml-1 transition hover:bg-white/[0.06] hover:text-accent group ${className}`}
        >
            {showAvatar && <PlayerAvatar name={name} photoUrl={photoUrl} size={size} />}
            <span className={`font-medium group-hover:underline underline-offset-2 ${size === 'lg' || size === 'xl' || size === '2xl' ? 'text-base sm:text-lg' : ''}`}>{name}</span>
        </Link>
    )
}