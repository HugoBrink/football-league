'use client'

import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import NavLinks from './NavLinks'

type League = {
    id: number;
    slug: string;
    name: string;
    city: string;
    current_season: number;
    pastSeasons: number[];
};

type Props = {
    leagues: League[];
};

export default function MobileHamburger({ leagues }: Props) {
    const [open, setOpen] = useState(false)

    return (
        <>
            <div className="mobile-header">
                <div>
                    <div className="text-lg font-bold tracking-tight">Grupeta do Futebol</div>
                </div>
                <button aria-label="Abrir menu" onClick={() => setOpen(true)} className="p-2.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10">
                    <Menu className="w-6 h-6" />
                </button>
            </div>

            <div className={`sm:hidden fixed inset-0 z-40 ${open ? '' : 'pointer-events-none'}`}>
                <div
                    className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`}
                    onClick={() => setOpen(false)}
                />
                <div className={`absolute top-0 left-0 h-full w-[min(100%,20rem)] transform transition-transform duration-300 ease-out ${open ? 'translate-x-0' : '-translate-x-full'}`}>
                    <div className="h-full nav-shell p-5 flex flex-col shadow-[8px_0_40px_rgba(0,0,0,0.5)]">
                        <div className="flex items-center justify-between mb-4">
                            <div className="font-bold">Menu</div>
                            <button aria-label="Fechar menu" onClick={() => setOpen(false)} className="p-2 rounded-xl border border-white/10 bg-white/5">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto" onClick={() => setOpen(false)}>
                            <NavLinks leagues={leagues} />
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}