import React from 'react'
import { PowerIcon, LogIn } from 'lucide-react'
import { signOut } from '../../auth'
import NavLinks from './NavLinks'
import { auth } from '@/auth'
import { getAllLeagues, getLeagueSeasons } from '@/app/lib/data'
import Link from 'next/link'
import { isAdmin, isPlayer } from '@/app/lib/authz'

export default async function SideNav() {
    const session = await auth();
    const leagues = await getAllLeagues();

    const leagueData = await Promise.all(
        leagues.map(async (l) => {
            const allSeasons = await getLeagueSeasons(l.id);
            const pastSeasons = allSeasons
                .filter(s => s < l.current_season)
                .sort((a, b) => b - a);
            return {
                id: l.id,
                slug: l.slug,
                name: l.name,
                city: l.city,
                current_season: l.current_season,
                pastSeasons,
            };
        })
    );

    return (
        <div className="sticky top-0 nav-shell text-white w-full h-screen p-5 flex flex-col justify-between relative overflow-hidden">
            <div
                className="absolute inset-x-0 top-0 h-32 opacity-40 pointer-events-none"
                style={{ background: 'linear-gradient(180deg, rgba(61,139,253,0.25) 0%, transparent 100%)' }}
            />
            <div className="relative flex flex-col min-h-0 flex-1">
                <div className="pb-6">
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-2xl" aria-hidden>⚽</span>
                        <h1 className="text-lg font-bold tracking-tight bg-gradient-to-r from-blue-200 via-white to-emerald-200 bg-clip-text text-transparent">
                            Grupeta do Futebol
                        </h1>
                    </div>
                    <p className="text-xs text-white/45 ml-9">Liga · Taça · Elo</p>
                </div>
                <div className="flex-1 overflow-y-auto min-h-0 pr-1">
                    <NavLinks leagues={leagueData} />
                </div>
            </div>
            <div className="relative space-y-2 pt-4 border-t border-white/10">
                {session?.user ? (
                    <>
                        <div className="px-2 py-2 rounded-xl bg-white/5 text-xs">
                            <p className="text-white/45 uppercase tracking-wider mb-0.5">Sessão</p>
                            <p className="font-medium truncate">{session.user.email}</p>
                            <p className="text-white/50 mt-0.5">
                                {isAdmin(session) ? 'Admin' : isPlayer(session) ? 'Jogador' : 'Utilizador'}
                            </p>
                        </div>
                        <form
                            action={async () => {
                                'use server';
                                await signOut();
                            }}
                        >
                            <button className="flex items-center justify-center space-x-2 w-full p-2.5 rounded-xl border border-red-400/20 bg-red-500/10 hover:bg-red-500/20 text-red-200 transition">
                                <PowerIcon className="w-5 h-5" />
                                <span className="text-sm font-medium">Sair</span>
                            </button>
                        </form>
                    </>
                ) : (
                    <Link
                        href="/login"
                        className="flex items-center justify-center gap-2 w-full p-2.5 rounded-xl bg-accent/20 border border-accent/30 text-white font-semibold hover:bg-accent/30 transition"
                    >
                        <LogIn className="w-5 h-5" />
                        Entrar
                    </Link>
                )}
            </div>
        </div>
    );
}