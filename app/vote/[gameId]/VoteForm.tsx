'use client'

import { useState, useTransition } from 'react'
import { submitVote } from '@/app/lib/actions'
import { useRouter } from 'next/navigation'

type Props = {
    gameId: number
    voterName: string
    playerNames: string[]
    gameDetailUrl?: string | null
    initialHasPaid?: boolean
    feeLabel: string
}

export default function VoteForm({
    gameId,
    voterName,
    playerNames,
    gameDetailUrl,
    initialHasPaid = false,
    feeLabel,
}: Props) {
    const [hasPaid, setHasPaid] = useState(initialHasPaid)
    const [bestPlayer, setBestPlayer] = useState('')
    const [disruptor, setDisruptor] = useState('')
    const [wall, setWall] = useState('')
    const [bestGoal, setBestGoal] = useState<string | null>(null)
    const [submitted, setSubmitted] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const router = useRouter()

    const otherPlayers = playerNames.filter(n => n !== voterName)
    const canSubmit = hasPaid

    const handleSubmit = () => {
        if (!hasPaid) {
            setError('Confirma o pagamento para submeter o voto.')
            return
        }
        setError(null)
        startTransition(async () => {
            const result = await submitVote({
                gameId,
                bestPlayer: bestPlayer || null,
                disruptor: disruptor || null,
                wall: wall || null,
                bestGoal: bestGoal || null,
                hasPaid,
            })
            if (result.success) {
                setSubmitted(true)
                if (gameDetailUrl) {
                    setTimeout(() => router.push(gameDetailUrl), 1500)
                } else {
                    router.refresh()
                }
            } else {
                setError(result.error ?? 'Erro ao submeter voto.')
            }
        })
    }

    if (submitted) {
        return (
            <div className="card p-6 text-center space-y-2">
                <div className="text-3xl">✅</div>
                <h2 className="font-semibold">Voto submetido!</h2>
                <p className="text-sm text-muted">Obrigado. Os resultados serão revelados quando a votação fechar.</p>
                {gameDetailUrl && (
                    <p className="text-xs text-muted">A redirecionar para o jogo...</p>
                )}
            </div>
        )
    }

    return (
        <div className="card p-4 space-y-4">
            <div className="text-center space-y-1">
                <h2 className="font-semibold">Votação MVP</h2>
                <p className="text-xs text-muted">
                    Sessão: <span className="font-medium text-[var(--foreground)]">{voterName}</span>
                    {' · '}voto anónimo nos resultados
                </p>
            </div>

            {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-2 text-sm text-red-300 text-center">
                    {error}
                </div>
            )}

            <label className={`flex items-center gap-3 px-3 py-3 rounded-xl border cursor-pointer transition-colors ${hasPaid ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-white/10 bg-white/[0.03] hover:border-emerald-500/30'}`}>
                <input
                    type="checkbox"
                    checked={hasPaid}
                    onChange={e => setHasPaid(e.target.checked)}
                    className="w-4 h-4 rounded"
                />
                <div>
                    <span className="text-sm font-medium">{hasPaid ? '✅' : '💰'} Já paguei ({feeLabel})</span>
                    <p className="text-xs text-muted">Confirma que fizeste o pagamento para este jogo</p>
                </div>
            </label>

            <div>
                <label className="block text-sm font-medium mb-1" htmlFor="bestPlayer">
                    ⭐ Melhor em Campo <span className="text-muted font-normal">(opcional)</span>
                </label>
                <select
                    id="bestPlayer"
                    className="w-full input-field"
                    value={bestPlayer}
                    onChange={e => setBestPlayer(e.target.value)}
                >
                    <option value="">Nenhum</option>
                    {otherPlayers.map(n => (
                        <option key={n} value={n}>{n}</option>
                    ))}
                </select>
            </div>

            <div>
                <label className="block text-sm font-medium mb-1" htmlFor="disruptor">
                    ⚡ Maior Desequilibrador <span className="text-muted font-normal">(opcional)</span>
                </label>
                <select
                    id="disruptor"
                    className="w-full input-field"
                    value={disruptor}
                    onChange={e => setDisruptor(e.target.value)}
                >
                    <option value="">Nenhum</option>
                    {otherPlayers.map(n => (
                        <option key={n} value={n}>{n}</option>
                    ))}
                </select>
            </div>

            <div>
                <label className="block text-sm font-medium mb-1" htmlFor="wall">
                    🧱 Maior Muralha <span className="text-muted font-normal">(opcional)</span>
                </label>
                <select
                    id="wall"
                    className="w-full input-field"
                    value={wall}
                    onChange={e => setWall(e.target.value)}
                >
                    <option value="">Nenhum</option>
                    {otherPlayers.map(n => (
                        <option key={n} value={n}>{n}</option>
                    ))}
                </select>
            </div>

            <div>
                <label className="block text-sm font-medium mb-1" htmlFor="bestGoal">
                    ⚽ Melhor Golo <span className="text-muted font-normal">(opcional)</span>
                </label>
                <select
                    id="bestGoal"
                    className="w-full input-field"
                    value={bestGoal ?? ''}
                    onChange={e => setBestGoal(e.target.value || null)}
                >
                    <option value="">Nenhum</option>
                    {otherPlayers.map(n => (
                        <option key={n} value={n}>{n}</option>
                    ))}
                </select>
            </div>

            <button
                type="button"
                onClick={handleSubmit}
                disabled={isPending || !canSubmit}
                className="w-full btn-primary py-3 disabled:opacity-40 disabled:cursor-not-allowed"
            >
                {isPending ? 'A submeter…' : !hasPaid ? 'Confirma o pagamento para votar' : 'Submeter voto'}
            </button>
        </div>
    )
}