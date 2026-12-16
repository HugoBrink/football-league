'use client'

import Link from 'next/link'
import PlayerAvatar from './PlayerAvatar'
import { usePlayerPhoto } from './PlayerPhotosProvider'

type LinkSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'

type Props = {
    name: string
    leagueSlug?: string
    photoUrl?: string | null
    showAvatar?: boolean
    size?: LinkSize
    /** `prominent` — listas de jogo, perfil; `compact` — classificação / tabelas densas */
    photoEmphasis?: 'prominent' | 'compact'
    /** `stack` — foto em cima, nome em baixo (cards estreitos) */
    layout?: 'inline' | 'stack'
    className?: string
}

/** Fotos maiores que o texto; nomes mantêm o escalão `size`. */
const avatarSizeProminent: Record<LinkSize, LinkSize> = {
    xs: 'md',
    sm: 'lg',
    md: 'xl',
    lg: '2xl',
    xl: '2xl',
    '2xl': '2xl',
}

const avatarSizeCompact: Record<LinkSize, LinkSize> = {
    xs: 'sm',
    sm: 'md',
    md: 'md',
    lg: 'lg',
    xl: 'lg',
    '2xl': 'xl',
}

const nameTextClass: Record<LinkSize, string> = {
    xs: 'text-xs leading-snug',
    sm: 'text-sm leading-snug',
    md: 'text-sm leading-snug',
    lg: 'text-base sm:text-lg leading-snug',
    xl: 'text-base sm:text-lg leading-snug',
    '2xl': 'text-lg leading-snug',
}

export default function PlayerLink({
    name,
    leagueSlug,
    photoUrl: photoUrlProp,
    showAvatar = true,
    size = 'sm',
    photoEmphasis = 'prominent',
    layout = 'inline',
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

    const avatarSizeFor = photoEmphasis === 'compact' ? avatarSizeCompact : avatarSizeProminent
    const isStack = layout === 'stack'
    const gapClass = isStack
        ? 'gap-1.5'
        : photoEmphasis === 'compact'
            ? 'gap-2'
            : 'gap-2.5 sm:gap-3'
    const layoutClass = isStack
        ? 'flex-col items-center text-center w-full'
        : 'flex-row flex-nowrap items-center max-w-full min-h-0'

    return (
        <Link
            href={href}
            onClick={e => e.stopPropagation()}
            className={`inline-flex ${layoutClass} ${gapClass} rounded-lg py-0.5 px-1 transition hover:bg-white/[0.06] hover:text-accent group ${className}`}
        >
            {showAvatar && (
                <PlayerAvatar
                    name={name}
                    photoUrl={photoUrl}
                    size={avatarSizeFor[size]}
                    className="shrink-0"
                />
            )}
            <span
                className={`font-medium group-hover:underline underline-offset-2 ${isStack ? 'w-full text-center leading-tight' : 'min-w-0 truncate'} ${nameTextClass[size]}`}
            >
                {name}
            </span>
        </Link>
    )
}