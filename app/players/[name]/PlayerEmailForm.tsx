'use client'

import { useState, useTransition } from 'react'
import { updatePlayerEmail } from '@/app/lib/actions'
import { Mail } from 'lucide-react'

export default function PlayerEmailForm({
    playerName,
    leagueId,
    currentEmail,
}: {
    playerName: string
    leagueId: number
    currentEmail: string | null
}) {
    const [email, setEmail] = useState(currentEmail ?? '')
    const [pending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)
    const [saved, setSaved] = useState(false)

    return (
        <div className="card p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
                <Mail className="w-4 h-4 text-accent" />
                Conta Google (Gmail)
            </div>
            <p className="text-xs text-muted">
                O jogador só consegue entrar com Google se o email for o Gmail que usa no telemóvel/PC.
            </p>
            <form
                className="space-y-3"
                onSubmit={(e) => {
                    e.preventDefault()
                    setError(null)
                    setSaved(false)
                    startTransition(async () => {
                        try {
                            await updatePlayerEmail(leagueId, playerName, email)
                            setSaved(true)
                        } catch (err) {
                            setError(err instanceof Error ? err.message : 'Erro ao guardar')
                        }
                    })
                }}
            >
                <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="nome@gmail.com"
                    className="input-field"
                    autoComplete="off"
                />
                <div className="flex flex-wrap gap-2 items-center">
                    <button type="submit" disabled={pending} className="btn-primary text-xs py-1.5">
                        {pending ? 'A guardar…' : 'Guardar email'}
                    </button>
                    {email && (
                        <button
                            type="button"
                            disabled={pending}
                            className="btn-ghost text-xs"
                            onClick={() => {
                                setEmail('')
                                startTransition(async () => {
                                    try {
                                        await updatePlayerEmail(leagueId, playerName, '')
                                        setSaved(true)
                                    } catch (err) {
                                        setError(err instanceof Error ? err.message : 'Erro')
                                    }
                                })
                            }}
                        >
                            Remover
                        </button>
                    )}
                </div>
                {saved && <p className="text-xs text-emerald-400">Email guardado.</p>}
                {error && <p className="text-xs text-red-400">{error}</p>}
            </form>
        </div>
    )
}