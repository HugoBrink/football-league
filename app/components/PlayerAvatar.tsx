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

const sizePx = { xs: 32, sm: 48, md: 64, lg: 80, xl: 104, '2xl': 128 } as const

export default function PlayerAvatar({ name, photoUrl, size = 'sm', className = '' }: Props) {
    const px = sizePx[size]
    const ring =
        size === 'xl' || size === '2xl'
            ? 'ring-2 ring-accent/40 shadow-glow'
            : size === 'lg' || size === 'md'
                ? 'ring-2 ring-inset ring-white/20 shadow-[0_4px_12px_rgba(0,0,0,0.4)]'
                : 'ring-1 ring-inset ring-white/15 shadow-none'

    const boxStyle = { width: px, height: px, minWidth: px, minHeight: px }

    if (photoUrl) {
        return (
            <Image
                src={photoUrl}
                alt={name}
                width={px}
                height={px}
                className={`block rounded-full object-cover object-center shrink-0 ${ring} ${className}`}
                style={boxStyle}
                unoptimized={photoUrl.startsWith('/uploads/')}
            />
        )
    }

    return (
        <span
            className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent/30 to-indigo-600/40 font-semibold text-white/90 ${ring} ${className}`}
            style={{ ...boxStyle, fontSize: px * 0.38 }}
            aria-hidden
        >
            {initials(name) || '?'}
        </span>
    )
}