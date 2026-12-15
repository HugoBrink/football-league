export const LEAGUE_THEME: Record<string, {
    label: string
    accent: string
    accentMuted: string
    gradient: string
    ring: string
}> = {
    porto: {
        label: 'Porto',
        accent: '#4f9cff',
        accentMuted: 'rgba(79, 156, 255, 0.2)',
        gradient: 'linear-gradient(135deg, #1e4a8a 0%, #3d8bfd 50%, #7c3aed 100%)',
        ring: 'ring-blue-400/40',
    },
    lisboa: {
        label: 'Lisboa',
        accent: '#34d399',
        accentMuted: 'rgba(52, 211, 153, 0.2)',
        gradient: 'linear-gradient(135deg, #065f46 0%, #10b981 50%, #06b6d4 100%)',
        ring: 'ring-emerald-400/40',
    },
}

export function leagueTheme(slug: string) {
    return LEAGUE_THEME[slug] ?? {
        label: slug,
        accent: '#a78bfa',
        accentMuted: 'rgba(167, 139, 250, 0.2)',
        gradient: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 100%)',
        ring: 'ring-violet-400/40',
    }
}