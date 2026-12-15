'use client'

import { useState, useTransition } from 'react'
import { renamePlayer } from '@/app/lib/actions'
import { useRouter } from 'next/navigation'
import { Pencil } from 'lucide-react'

export default function RenamePlayerForm({
    playerName,
    leagueId,
    leagueSlug,
    forPlayer,
}: {
    playerName: string;
    leagueId: number;
    leagueSlug: string;
    /** Jogador a editar o próprio perfil (copy mais simples) */
    forPlayer?: boolean;
}) {
    const [editing, setEditing] = useState(false)
    const [newName, setNewName] = useState(playerName)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const router = useRouter()

    if (!editing) {
        return (
            <div className="card p-4">
                <div className="flex items-center justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 text-sm font-semibold">
                            <Pencil className="w-4 h-4 text-accent" />
                            {forPlayer ? 'O teu nome' : 'Nome do jogador'}
                        </div>
                        <p className="text-xs text-muted mt-1">
                            {forPlayer
                                ? 'Aparece na tabela, jogos e estatísticas desta liga.'
                                : 'Altera o nome em todas as seasons e nos votos MVP.'}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="btn-ghost text-xs shrink-0"
                    >
                        Editar
                    </button>
                </div>
            </div>
        )
    }

    return (
        <div className="card p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
                <Pencil className="w-4 h-4 text-accent" />
                {forPlayer ? 'Alterar o teu nome' : 'Alterar nome'}
            </div>
            <input
                type="text"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                className="input-field"
                autoFocus
                maxLength={80}
            />
            <div className="flex flex-wrap gap-2">
                <button
                    type="button"
                    onClick={() => {
                        if (newName.trim() === playerName) {
                            setEditing(false)
                            return
                        }
                        setError(null)
                        startTransition(async () => {
                            try {
                                await renamePlayer(leagueId, playerName, newName.trim())
                                router.push(`/players/${encodeURIComponent(newName.trim())}?league=${leagueSlug}`)
                                router.refresh()
                            } catch (e) {
                                setError(e instanceof Error ? e.message : 'Erro ao guardar')
                            }
                        })
                    }}
                    disabled={isPending || !newName.trim()}
                    className="btn-primary text-xs py-1.5"
                >
                    {isPending ? 'A guardar…' : 'Guardar'}
                </button>
                <button
                    type="button"
                    onClick={() => {
                        setNewName(playerName)
                        setEditing(false)
                        setError(null)
                    }}
                    className="btn-ghost text-xs"
                >
                    Cancelar
                </button>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
    )
}