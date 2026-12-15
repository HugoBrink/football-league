'use client'

import { Archive, Globe, Home, List, LogIn, MoreHorizontal, Swords, Trophy, TrendingUp, User, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { leagueTheme } from './leagueTheme'

type League = {
    id: number
    slug: string
    name: string
    city: string
    current_season: number
    pastSeasons: number[]
}

export default function MobileShell({ leagues }: { leagues: League[] }) {
    const pathname = usePathname()
    const searchParams = useSearchParams()
    const [sheetOpen, setSheetOpen] = useState(false)

    const leagueFromPath = leagues.find(l => pathname.startsWith(`/dashboard/${l.slug}`))?.slug
    const leagueFromQuery = searchParams?.get('league') ?? undefined
    const currentSlug = leagueFromPath ?? leagueFromQuery ?? leagues[0]?.slug
    const currentLeague = leagues.find(l => l.slug === currentSlug)
    const theme = leagueTheme(currentSlug ?? 'porto')

    useEffect(() => {
        setSheetOpen(false)
    }, [pathname])

    useEffect(() => {
        document.body.style.overflow = sheetOpen ? 'hidden' : ''
        return () => { document.body.style.overflow = '' }
    }, [sheetOpen])

    const tabs = currentLeague
        ? [
            { key: 'table', label: 'Tabela', href: `/dashboard/${currentLeague.slug}`, icon: Home, match: (p: string) => p === `/dashboard/${currentLeague.slug}` },
            { key: 'games', label: 'Jogos', href: `/dashboard/${currentLeague.slug}/games`, icon: List, match: (p: string) => p.includes('/games') },
            { key: 'cup', label: 'Taça', href: `/dashboard/${currentLeague.slug}/tournament`, icon: Trophy, match: (p: string) => p.includes('/tournament') },
            { key: 'stats', label: 'Stats', href: `/players?league=${currentLeague.slug}`, icon: User, match: (p: string) => p.startsWith('/players') && !p.includes('/elo') && !p.includes('/duels') },
            { key: 'more', label: 'Mais', href: '#', icon: MoreHorizontal, match: () => false, action: () => setSheetOpen(true) },
        ]
        : []

    return (
        <>
            {/* Top bar */}
            <header
                className="lg:hidden sticky top-0 z-40 border-b border-white/10 backdrop-blur-xl"
                style={{ background: 'linear-gradient(180deg, rgba(12,16,24,0.95) 0%, rgba(12,16,24,0.85) 100%)' }}
            >
                <div className="px-3 pt-3 pb-2">
                    <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="min-w-0">
                            <p className="text-[10px] uppercase tracking-widest text-white/45 font-semibold">Grupeta do Futebol</p>
                            <p className="text-sm font-bold truncate" style={{ color: theme.accent }}>
                                {currentLeague?.name ?? 'Liga'}
                            </p>
                        </div>
                        {currentLeague && (
                            <span
                                className="shrink-0 text-[10px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full border"
                                style={{
                                    color: theme.accent,
                                    borderColor: theme.accentMuted,
                                    background: theme.accentMuted,
                                }}
                            >
                                S{currentLeague.current_season}
                            </span>
                        )}
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-none">
                        {leagues.map(l => {
                            const t = leagueTheme(l.slug)
                            const active = l.slug === currentSlug
                            return (
                                <Link
                                    key={l.slug}
                                    href={`/dashboard/${l.slug}`}
                                    className={`shrink-0 px-4 py-2 rounded-full text-sm font-semibold transition-all border ${active ? 'text-white shadow-lg' : 'text-white/60 border-white/10 bg-white/5'}`}
                                    style={active ? { background: t.gradient, borderColor: 'transparent' } : undefined}
                                >
                                    {l.city}
                                </Link>
                            )
                        })}
                        <Link
                            href="/dashboard/geral"
                            className={`shrink-0 px-3 py-2 rounded-full text-sm font-medium border flex items-center gap-1.5 ${pathname === '/dashboard/geral' ? 'bg-violet-500/25 border-violet-400/40 text-violet-200' : 'border-white/10 text-white/50 bg-white/5'}`}
                        >
                            <Globe className="w-3.5 h-3.5" />
                            Geral
                        </Link>
                    </div>
                </div>
            </header>

            {/* Bottom nav */}
            {tabs.length > 0 && (
                <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-white/10 pb-[env(safe-area-inset-bottom)]"
                    style={{ background: 'rgba(10, 14, 20, 0.92)', backdropFilter: 'blur(16px)' }}
                >
                    <div className="flex items-stretch justify-around px-1 pt-1">
                        {tabs.map(tab => {
                            const active = tab.key === 'more' ? sheetOpen : tab.match(pathname)
                            const Icon = tab.icon
                            const inner = (
                                <>
                                    <Icon className={`w-5 h-5 ${active ? '' : 'opacity-70'}`} strokeWidth={active ? 2.5 : 2} />
                                    <span className="text-[10px] font-semibold mt-0.5">{tab.label}</span>
                                </>
                            )
                            if (tab.action) {
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={tab.action}
                                        className={`flex flex-col items-center justify-center flex-1 py-2 rounded-xl transition-colors ${sheetOpen ? 'text-white' : 'text-white/55'}`}
                                        style={sheetOpen ? { color: theme.accent } : undefined}
                                    >
                                        {inner}
                                    </button>
                                )
                            }
                            return (
                                <Link
                                    key={tab.key}
                                    href={tab.href}
                                    className={`relative flex flex-col items-center justify-center flex-1 py-2 rounded-xl transition-all ${active ? '' : 'text-white/55'}`}
                                    style={active ? { color: theme.accent } : undefined}
                                >
                                    {active && (
                                        <span
                                            className="absolute -top-0.5 w-10 h-1 rounded-full"
                                            style={{ background: theme.accent }}
                                        />
                                    )}
                                    {inner}
                                </Link>
                            )
                        })}
                    </div>
                </nav>
            )}

            {/* More sheet */}
            <div className={`lg:hidden fixed inset-0 z-50 ${sheetOpen ? '' : 'pointer-events-none'}`}>
                <button
                    type="button"
                    aria-label="Fechar menu"
                    className={`absolute inset-0 bg-black/70 transition-opacity ${sheetOpen ? 'opacity-100' : 'opacity-0'}`}
                    onClick={() => setSheetOpen(false)}
                />
                <div
                    className={`absolute bottom-0 inset-x-0 max-h-[85vh] rounded-t-3xl border border-white/10 flex flex-col transition-transform duration-300 ease-out ${sheetOpen ? 'translate-y-0' : 'translate-y-full'}`}
                    style={{ background: 'linear-gradient(180deg, #1a2433 0%, #0c1018 100%)' }}
                >
                    <div className="flex items-center justify-between px-5 pt-4 pb-2">
                        <h2 className="font-bold text-lg">Mais opções</h2>
                        <button type="button" onClick={() => setSheetOpen(false)} className="p-2 rounded-full bg-white/10">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                    <div className="px-3 pb-6 overflow-y-auto">
                        <p className="px-2 text-xs text-white/40 uppercase tracking-wider mb-2">Atalhos</p>
                        <div className="grid grid-cols-2 gap-2 mb-4">
                            {currentLeague && [
                                { href: `/players/elo?league=${currentLeague.slug}`, label: 'Elo', icon: TrendingUp, color: 'from-cyan-500/30 to-blue-600/20 border-cyan-400/30' },
                                { href: `/players/duels?league=${currentLeague.slug}`, label: 'Duelos', icon: Swords, color: 'from-orange-500/30 to-red-600/20 border-orange-400/30' },
                                { href: `/players?league=${currentLeague.slug}`, label: 'Destaques', icon: User, color: 'from-pink-500/30 to-purple-600/20 border-pink-400/30' },
                                { href: `/dashboard/geral`, label: 'Geral', icon: Globe, color: 'from-violet-500/30 to-indigo-600/20 border-violet-400/30' },
                            ].map(item => (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    onClick={() => setSheetOpen(false)}
                                    className={`flex items-center gap-3 p-3 rounded-2xl border bg-gradient-to-br ${item.color}`}
                                >
                                    <item.icon className="w-5 h-5 shrink-0" />
                                    <span className="font-semibold text-sm">{item.label}</span>
                                </Link>
                            ))}
                        </div>
                        {currentLeague && currentLeague.pastSeasons.length > 0 && (
                            <>
                                <p className="px-2 text-xs text-white/40 uppercase tracking-wider mb-2 flex items-center gap-1">
                                    <Archive className="w-3.5 h-3.5" /> Seasons
                                </p>
                                <div className="flex flex-wrap gap-2 mb-4 px-1">
                                    {currentLeague.pastSeasons.map(s => (
                                        <Link
                                            key={s}
                                            href={`/dashboard/${currentLeague.slug}/season/${s}`}
                                            onClick={() => setSheetOpen(false)}
                                            className="px-3 py-1.5 rounded-full text-sm bg-white/5 border border-white/10 hover:bg-white/10"
                                        >
                                            Season {s}
                                        </Link>
                                    ))}
                                </div>
                            </>
                        )}
                        <Link
                            href="/login"
                            onClick={() => setSheetOpen(false)}
                            className="mt-4 flex items-center justify-center gap-2 w-full py-3 rounded-2xl border border-accent/30 bg-accent/15 font-semibold text-sm"
                        >
                            <LogIn className="w-4 h-4" />
                            Entrar com Google
                        </Link>
                    </div>
                </div>
            </div>
        </>
    )
}