'use client'

import { useMemo, useState, useTransition } from 'react'
import { submitVote } from '@/app/lib/actions'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

type Props = {
    gameId: number
    /** Definido quando o votante entrou com Google ligado ao perfil */
    voterName?: string
    /** Jogadores sem conta Google — escolhem o nome aqui */
    guestEligibleNames?: string[]
    ballotedVoters: string[]
    playerNames: string[]
    gameDetailUrl?: string | null
    initialHasPaid?: boolean
    feeLabel: string
    loginUrl?: string | null
}

export default function VoteForm({
    gameId,
    voterName: boundVoterName,
    guestEligibleNames = [],
    ballotedVoters,
    playerNames,
    gameDetailUrl,
    initialHasPaid = false,
    feeLabel,
    loginUrl,
}: Props) {
    const isGuestFlow = !boundVoterName && guestEligibleNames.length > 0
    const [guestIdentity, setGuestIdentity] = useState('')
    const voterName = boundVoterName ?? (guestIdentity || null)

    const [hasPaid, setHasPaid] = useState(initialHasPaid)
    const [bestPlayer, setBestPlayer] = useState('')
    const [disruptor, setDisruptor] = useState('')
    const [wall, setWall] = useState('')
    const [bestGoal, setBestGoal] = useState<string | null>(null)
    const [submitted, setSubmitted] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()
    const router = useRouter()

    const ballotedSet = useMemo(() => new Set(ballotedVoters), [ballotedVoters])
    const guestOptions = useMemo(
        () => guestEligibleNames.filter(n => !ballotedSet.has(n)),
        [guestEligibleNames, ballotedSet],
    )

    const otherPlayers = voterName ? playerNames.filter(n => n !== voterName) : []
    const alreadyVotedGuest = isGuestFlow && guestIdentity && ballotedSet.has(guestIdentity)
    const canSubmit = !!voterName && hasPaid && !alreadyVotedGuest

    const handleSubmit = () => {
        if (!voterName) {
            setError('Escolhe o teu nome na lista.')
            return
        }
        if (!hasPaid) {
            setError('Confirma o pagamento para submeter o voto.')
            return
        }
        setError(null)
        startTransition(async () => {
            const result = await submitVote({
                gameId,
                voterName: boundVoterName ? undefined : voterName,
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

    if (isGuestFlow && guestOptions.length === 0) {
        return (
            <div className="card p-6 text-center space-y-3">
                <p className="text-sm text-muted">Todos os jogadores sem conta já votaram, ou não há mais nomes disponíveis.</p>
                {loginUrl && (
                    <Link href={loginUrl} className="text-sm text-accent hover:underline">
                        Tens Gmail no perfil? Inicia sessão
                    </Link>
                )}
            </div>
        )
    }

    return (
        <div className="card p-4 space-y-4">
            <div className="text-center space-y-1">
                <h2 className="font-semibold">Votação MVP</h2>
                {boundVoterName ? (
                    <p className="text-xs text-muted">
                        Conta: <span className="font-medium text-[var(--foreground)]">{boundVoterName}</span>
                        {' · '}voto anónimo nos resultados
                    </p>
                ) : (
                    <p className="text-xs text-muted">
                        Sem conta Google? Escolhe o teu nome abaixo.
                        {loginUrl && (
                            <>
                                {' '}
                                <Link href={loginUrl} className="text-accent hover:underline">
                                    Entrar com Google
                                </Link>
                                {' '}se o teu perfil tiver email.
                            </>
                        )}
                    </p>
                )}
            </div>

            {isGuestFlow && (
                <div>
                    <label className="block text-sm font-medium mb-1" htmlFor="guestIdentity">
                        Quem és?
                    </label>
                    <select
                        id="guestIdentity"
                        className="w-full input-field"
                        value={guestIdentity}
                        onChange={e => setGuestIdentity(e.target.value)}
                    >
                        <option value="">Escolhe o teu nome</option>
                        {guestOptions.map(n => (
                            <option key={n} value={n}>{n}</option>
                        ))}
                    </select>
                    {alreadyVotedGuest && (
                        <p className="text-xs text-amber-400/90 mt-1">Este nome já votou neste jogo.</p>
                    )}
                </div>
            )}

            {error && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-2 text-sm text-red-300 text-center">
                    {error}
                </div>
            )}

            {voterName && !alreadyVotedGuest && (
                <>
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
                        {isPending ? 'A submeter…' : !voterName ? 'Escolhe o teu nome' : !hasPaid ? 'Confirma o pagamento para votar' : 'Submeter voto'}
                    </button>
                </>
            )}
        </div>
    )
}