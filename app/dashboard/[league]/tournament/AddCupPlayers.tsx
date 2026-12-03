'use client'

import { UserPlus, Loader2 } from 'lucide-react';
import { useState, useTransition } from 'react';
import { addPlayersToCupAction } from './actions';

type SimplePlayer = { id: string; name: string };

type Props = {
    leagueSlug: string;
    allPlayers: SimplePlayer[];
    participantIds: string[];
    canAddPlayers: boolean;
    blockReason?: string;
};

export default function AddCupPlayers({
    leagueSlug,
    allPlayers,
    participantIds,
    canAddPlayers,
    blockReason,
}: Props) {
    const [open, setOpen] = useState(false);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [preserveDraw, setPreserveDraw] = useState(true);
    const [isPending, startTransition] = useTransition();

    const inCup = new Set(participantIds);
    const available = allPlayers.filter(p => !inCup.has(p.id));

    const toggle = (id: string) => {
        const next = new Set(selected);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        setSelected(next);
    };

    const handleAdd = () => {
        if (selected.size === 0) {
            alert('Seleciona pelo menos um jogador');
            return;
        }
        const names = [...selected].map(id => allPlayers.find(p => p.id === id)?.name ?? '?').join(', ');
        const msg = preserveDraw
            ? `Adicionar ${selected.size} jogador(es) mantendo o sorteio actual?\n\n${names}\n\nPreenchem BYEs em falta; o que sobrar entra em novos jogos no fim do bracket.`
            : `Adicionar ${selected.size} jogador(es) e voltar a sortear TODA a 1.ª ronda?\n\n${names}`;
        if (!confirm(msg)) return;

        startTransition(async () => {
            try {
                await addPlayersToCupAction(leagueSlug, [...selected], preserveDraw);
                setSelected(new Set());
                setOpen(false);
            } catch (e) {
                alert(e instanceof Error ? e.message : 'Erro ao adicionar jogadores');
            }
        });
    };

    if (!canAddPlayers) {
        if (!blockReason) return null;
        return (
            <p className="text-xs text-gray-500 border rounded-lg bg-gray-50 px-3 py-2">
                {blockReason}
            </p>
        );
    }

    if (available.length === 0) {
        return (
            <p className="text-xs text-gray-500 border rounded-lg bg-gray-50 px-3 py-2">
                Todos os jogadores da época já estão na taça.
            </p>
        );
    }

    return (
        <div className="border rounded-lg bg-white overflow-hidden">
            <button
                type="button"
                onClick={() => setOpen(!open)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-900 hover:bg-gray-50"
            >
                <span className="flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-blue-600" />
                    Adicionar jogadores ao sorteio
                </span>
                <span className="text-gray-400 text-xs">{open ? '▼' : '▶'}</span>
            </button>
            {open && (
                <div className="px-4 pb-4 space-y-3 border-t">
                    <p className="text-xs text-gray-600 pt-3">
                        Só disponível antes de qualquer jogo da taça ser decidido.
                    </p>
                    <label className="flex items-start gap-2 text-sm text-gray-800 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={preserveDraw}
                            onChange={e => setPreserveDraw(e.target.checked)}
                            className="rounded mt-0.5"
                        />
                        <span>
                            <strong>Manter sorteio actual</strong> — ocupa lugares de BYE e só depois acrescenta
                            confrontos novos no fim (sem mexer nos jogos já definidos).
                        </span>
                    </label>
                    {!preserveDraw && (
                        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1.5">
                            Com esta opção desligada, toda a 1.ª ronda é sorteada de novo com todos os participantes.
                        </p>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {available.map(player => (
                            <label
                                key={player.id}
                                className="flex items-center space-x-2 cursor-pointer"
                            >
                                <input
                                    type="checkbox"
                                    checked={selected.has(player.id)}
                                    onChange={() => toggle(player.id)}
                                    className="rounded"
                                />
                                <span className="text-sm text-gray-900">{player.name}</span>
                            </label>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={handleAdd}
                        disabled={isPending || selected.size === 0}
                        className="px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg disabled:bg-gray-300 flex items-center gap-2"
                    >
                        {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                        {isPending
                            ? 'A adicionar…'
                            : preserveDraw
                              ? `Adicionar (${selected.size})`
                              : `Adicionar e re-sortear (${selected.size})`}
                    </button>
                </div>
            )}
        </div>
    );
}