'use client'

import { Archive, Globe, Home, List, Swords, Trophy, User, ChevronDown, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { useState, useEffect } from 'react'
import { leagueTheme } from './leagueTheme'

type League = {
    id: number;
    slug: string;
    name: string;
    city: string;
    current_season: number;
    pastSeasons: number[];
};

type NavLinksProps = {
    leagues: League[];
};

const NAV_COLORS = [
    { bg: 'bg-blue-500/20', text: 'text-blue-300', border: 'border-blue-400/25' },
    { bg: 'bg-emerald-500/20', text: 'text-emerald-300', border: 'border-emerald-400/25' },
    { bg: 'bg-amber-500/20', text: 'text-amber-300', border: 'border-amber-400/25' },
    { bg: 'bg-pink-500/20', text: 'text-pink-300', border: 'border-pink-400/25' },
    { bg: 'bg-cyan-500/20', text: 'text-cyan-300', border: 'border-cyan-400/25' },
    { bg: 'bg-violet-500/20', text: 'text-violet-300', border: 'border-violet-400/25' },
]

export default function NavLinks({ leagues }: NavLinksProps) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [seasonsOpen, setSeasonsOpen] = useState(false);

    const leagueFromPath = leagues.find(l => pathname.startsWith(`/dashboard/${l.slug}`))?.slug;
    const leagueFromQuery = searchParams?.get('league') ?? undefined;
    const detectedSlug = leagueFromPath ?? leagueFromQuery;

    const [lastLeagueSlug, setLastLeagueSlug] = useState<string | undefined>(detectedSlug ?? leagues[0]?.slug);

    useEffect(() => {
        if (detectedSlug) setLastLeagueSlug(detectedSlug);
    }, [detectedSlug]);

    const currentLeagueSlug = detectedSlug ?? lastLeagueSlug;
    const currentLeague = leagues.find(l => l.slug === currentLeagueSlug);

    const leagueNavItems = currentLeague ? [
        { name: `Tabela (S${currentLeague.current_season})`, href: `/dashboard/${currentLeague.slug}`, icon: Home },
        { name: `Jogos (S${currentLeague.current_season})`, href: `/dashboard/${currentLeague.slug}/games`, icon: List },
        { name: 'Taça', href: `/dashboard/${currentLeague.slug}/tournament`, icon: Trophy },
        { name: 'Destaques', href: `/players?league=${currentLeague.slug}`, icon: User },
        { name: 'Duelos', href: `/players/duels?league=${currentLeague.slug}`, icon: Swords },
        { name: 'Elo', href: `/players/elo?league=${currentLeague.slug}`, icon: TrendingUp },
    ] : [];

    useEffect(() => {
        if (currentLeague && pathname.includes('/season/')) {
            setSeasonsOpen(true);
        }
    }, [pathname, currentLeague]);

    const isActive = (href: string) => {
        if (href.includes('?')) {
            return pathname === href.split('?')[0];
        }
        return pathname === href;
    };

    return (
        <div className="space-y-1.5">
            <div className="flex gap-2 mb-4">
                {leagues.map(league => {
                    const t = leagueTheme(league.slug)
                    const active = currentLeagueSlug === league.slug
                    return (
                        <Link
                            key={league.slug}
                            href={`/dashboard/${league.slug}`}
                            className={`flex-1 text-center py-2.5 px-2 rounded-xl text-sm font-bold transition-all border ${active ? 'text-white border-transparent shadow-lg' : 'bg-white/5 text-white/65 border-white/10 hover:bg-white/10'}`}
                            style={active ? { background: t.gradient } : undefined}
                        >
                            {league.city}
                        </Link>
                    )
                })}
            </div>

            {leagueNavItems.map((item, i) => {
                const colors = NAV_COLORS[i % NAV_COLORS.length]
                const active = isActive(item.href)
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-3 p-2.5 rounded-xl transition border ${active ? `${colors.bg} ${colors.border} text-white` : 'border-transparent text-white/70 hover:bg-white/5'}`}
                    >
                        <span className={`flex items-center justify-center w-9 h-9 rounded-lg border ${colors.bg} ${colors.border}`}>
                            <item.icon className={`h-4 w-4 ${colors.text}`} />
                        </span>
                        <span className="font-medium text-sm">{item.name}</span>
                    </Link>
                )
            })}

            <div className="border-t border-white/10 my-3" />

            <Link
                href="/dashboard/geral"
                className={`flex items-center gap-3 p-2.5 rounded-xl transition border ${pathname === '/dashboard/geral' ? 'bg-violet-500/15 border-violet-400/30 text-white' : 'border-transparent text-white/70 hover:bg-white/5'}`}
            >
                <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-violet-500/20 border border-violet-400/25">
                    <Globe className="h-4 w-4 text-violet-300" />
                </span>
                <span className="font-medium text-sm">Classificação Geral</span>
            </Link>

            {currentLeague && currentLeague.pastSeasons.length > 0 && (
                <>
                    <button
                        type="button"
                        onClick={() => setSeasonsOpen(!seasonsOpen)}
                        className="flex items-center justify-between w-full p-2.5 rounded-xl hover:bg-white/5 text-left text-white/70"
                    >
                        <div className="flex items-center gap-3">
                            <span className="flex items-center justify-center w-9 h-9 rounded-lg bg-white/5 border border-white/10">
                                <Archive className="h-4 w-4 text-white/50" />
                            </span>
                            <span className="font-medium text-sm">Seasons anteriores</span>
                        </div>
                        <ChevronDown className={`h-4 w-4 transition-transform ${seasonsOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {seasonsOpen && (
                        <div className="ml-12 space-y-1">
                            {currentLeague.pastSeasons.map(s => (
                                <Link
                                    key={s}
                                    href={`/dashboard/${currentLeague.slug}/season/${s}`}
                                    className={`block p-2 rounded-lg text-sm transition ${pathname.startsWith(`/dashboard/${currentLeague.slug}/season/${s}`) ? 'bg-white/10 text-white font-semibold' : 'text-white/55 hover:bg-white/5'}`}
                                >
                                    Season {s}
                                </Link>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}