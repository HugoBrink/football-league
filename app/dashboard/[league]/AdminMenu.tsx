'use client'

import { Settings, CalendarPlus, Euro } from 'lucide-react';
import { startNewSeason, updateLeagueDefaultPlayerFee } from '@/app/lib/actions';
import { centsToEurosInputValue } from '@/app/lib/playerFee';
import { useState, useRef, useEffect, useTransition } from 'react';
import { useRouter } from 'next/navigation';

type Props = {
    leagueSlug: string;
    currentSeason: number;
    defaultPlayerFeeCents: number;
};

export default function AdminMenu({ leagueSlug, currentSeason, defaultPlayerFeeCents }: Props) {
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [feeValue, setFeeValue] = useState(centsToEurosInputValue(defaultPlayerFeeCents));
    const [feeError, setFeeError] = useState<string | null>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const router = useRouter();

    useEffect(() => {
        setFeeValue(centsToEurosInputValue(defaultPlayerFeeCents));
    }, [defaultPlayerFeeCents]);

    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleNewSeason = () => {
        const confirmed = confirm(
            `Tens a certeza que queres iniciar a Season ${currentSeason + 1}?\n\n` +
            `Isto vai:\n` +
            `• Copiar todos os jogadores atuais para a nova season (stats a zero)\n` +
            `• A Season ${currentSeason} fica arquivada em "Seasons Anteriores"\n\n` +
            `Esta acao nao pode ser desfeita.`
        );
        if (!confirmed) return;

        startTransition(async () => {
            await startNewSeason(leagueSlug);
        });
        setOpen(false);
    };

    const handleSaveDefaultFee = () => {
        setFeeError(null);
        startTransition(async () => {
            const res = await updateLeagueDefaultPlayerFee(leagueSlug, feeValue);
            if (!res.success) {
                setFeeError(res.error ?? 'Erro');
                return;
            }
            router.refresh();
        });
    };

    return (
        <div className="relative" ref={menuRef}>
            <button
                type="button"
                onClick={() => setOpen(!open)}
                className="p-2 rounded-xl text-muted hover:text-foreground hover:bg-white/10 transition-colors border border-white/10"
                title="Admin"
            >
                <Settings className="w-5 h-5" />
            </button>

            {open && (
                <div className="absolute right-0 top-full mt-1 w-72 card p-2 z-50 shadow-xl space-y-1">
                    <div className="px-2 py-1.5 text-xs font-semibold text-muted uppercase tracking-wider">
                        Admin
                    </div>
                    <div className="px-2 py-2 border-b border-white/[0.06] space-y-2">
                        <div className="flex items-center gap-2 text-sm font-medium">
                            <Euro className="w-4 h-4 text-accent shrink-0" />
                            Valor predefinido por jogo
                        </div>
                        <div className="flex gap-2">
                            <input
                                type="text"
                                inputMode="decimal"
                                className="input-field flex-1 text-sm py-1.5"
                                value={feeValue}
                                onChange={e => setFeeValue(e.target.value)}
                                aria-label="Valor predefinido em euros"
                            />
                            <button
                                type="button"
                                disabled={isPending}
                                onClick={handleSaveDefaultFee}
                                className="btn-primary text-xs py-1.5 px-2 shrink-0"
                            >
                                OK
                            </button>
                        </div>
                        {feeError && <p className="text-xs text-red-400">{feeError}</p>}
                        <p className="text-[10px] text-muted">Usado em jogos novos sem valor próprio.</p>
                    </div>
                    <button
                        type="button"
                        onClick={handleNewSeason}
                        disabled={isPending}
                        className="w-full flex items-center gap-2.5 px-2 py-2.5 text-sm hover:bg-white/[0.04] disabled:opacity-50 transition-colors text-left rounded-lg"
                    >
                        <CalendarPlus className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div>
                            <p className="font-medium">Iniciar Nova Season</p>
                            <p className="text-xs text-muted">Avança para a Season {currentSeason + 1}</p>
                        </div>
                    </button>
                </div>
            )}
        </div>
    );
}