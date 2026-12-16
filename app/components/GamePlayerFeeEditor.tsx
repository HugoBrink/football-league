'use client'

import { updateGamePlayerFee } from '@/app/lib/actions'
import { centsToEurosInputValue } from '@/app/lib/playerFee'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'

export default function GamePlayerFeeEditor({
    gameId,
    leagueSlug,
    feeCents,
}: {
    gameId: number
    leagueSlug: string
    feeCents: number
}) {
    const [value, setValue] = useState(centsToEurosInputValue(feeCents))
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const router = useRouter()

    return (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 space-y-2">
            <label className="block text-xs font-medium text-muted" htmlFor="game-player-fee">
                Valor por jogador neste jogo
            </label>
            <div className="flex gap-2">
                <input
                    id="game-player-fee"
                    type="text"
                    inputMode="decimal"
                    className="input-field flex-1"
                    value={value}
                    onChange={e => setValue(e.target.value)}
                    placeholder="5,90"
                />
                <button
                    type="button"
                    disabled={isPending}
                    className="btn-primary text-xs shrink-0"
                    onClick={() => {
                        setError(null)
                        startTransition(async () => {
                            const res = await updateGamePlayerFee(gameId, leagueSlug, value)
                            if (!res.success) {
                                setError(res.error ?? 'Erro')
                                return
                            }
                            router.refresh()
                        })
                    }}
                >
                    {isPending ? '…' : 'Guardar'}
                </button>
            </div>
            {error && <p className="text-xs text-red-400">{error}</p>}
            <p className="text-[10px] text-muted">Usado na votação («Já paguei») e na lista de pagamentos.</p>
        </div>
    )
}