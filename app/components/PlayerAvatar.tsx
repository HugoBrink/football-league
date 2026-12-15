import Image from 'next/image'

function initials(name: string) {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(w => w[0]?.toUpperCase() ?? '')
        .join('')
}

type Props = {
    name: string
    photoUrl?: string | null
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
    className?: string
}

const sizePx = { xs: 24, sm: 32, md: 44, lg: 56, xl: 80, '2xl': 104 } as const

export default function PlayerAvatar({ name, photoUrl, size = 'sm', className = '' }: Props) {
    const px = sizePx[size]
    const ring =
        size === 'xl' || size === '2xl'
            ? 'ring-2 ring-accent/40 shadow-glow'
            : size === 'lg' || size === 'md'
                ? 'ring-2 ring-white/20 shadow-[0_4px_12px_rgba(0,0,0,0.4)]'
                : 'ring-1 ring-white/15 shadow-[0_2px_8px_rgba(0,0,0,0.35)]'

    if (photoUrl) {
        return (
            <Image
                src={photoUrl}
                alt={name}
                width={px}
                height={px}
                className={`rounded-full object-cover shrink-0 ${ring} ${className}`}
                unoptimized={photoUrl.startsWith('/uploads/')}
            />
        )
    }

    return (
        <span
            className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent/30 to-indigo-600/40 font-semibold text-white/90 ${ring} ${className}`}
            style={{ width: px, height: px, fontSize: px * 0.38 }}
            aria-hidden
        >
            {initials(name) || '?'}
        </span>
    )
}