'use client'

import { useState, useTransition } from 'react'
import { updatePlayerPhoto } from '@/app/lib/actions'
import PlayerAvatar from '@/app/components/PlayerAvatar'
import { Camera } from 'lucide-react'

export default function PlayerPhotoForm({
    playerName,
    leagueId,
    currentPhotoUrl,
}: {
    playerName: string
    leagueId: number
    currentPhotoUrl: string | null
}) {
    const [preview, setPreview] = useState<string | null>(currentPhotoUrl)
    const [pending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)

    return (
        <div className="card p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
                <Camera className="w-4 h-4 text-accent" />
                Foto de perfil
            </div>
            <div className="flex justify-center py-2">
                <PlayerAvatar name={playerName} photoUrl={preview} size="xl" />
            </div>
            <form
                className="space-y-3"
                action={(formData) => {
                    setError(null)
                    startTransition(async () => {
                        try {
                            await updatePlayerPhoto(leagueId, playerName, formData)
                            const file = formData.get('photo') as File | null
                            const url = (formData.get('photo_url') as string)?.trim()
                            if (file?.size) {
                                setPreview(URL.createObjectURL(file))
                            } else if (formData.get('remove') === 'true') {
                                setPreview(null)
                            } else if (url) {
                                setPreview(url)
                            }
                        } catch (e) {
                            setError(e instanceof Error ? e.message : 'Erro ao guardar foto')
                        }
                    })
                }}
            >
                <label className="block text-xs text-muted">Carregar imagem (máx. 3 MB)</label>
                <input
                    type="file"
                    name="photo"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="input-field text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-accent/20 file:px-3 file:py-1 file:text-accent"
                />
                <label className="block text-xs text-muted">Ou URL da imagem</label>
                <input
                    type="url"
                    name="photo_url"
                    placeholder="https://..."
                    className="input-field"
                    defaultValue={currentPhotoUrl?.startsWith('http') ? currentPhotoUrl : ''}
                />
                <div className="flex flex-wrap gap-2 pt-1">
                    <button type="submit" disabled={pending} className="btn-primary text-xs py-1.5">
                        {pending ? 'A guardar…' : 'Guardar foto'}
                    </button>
                    {preview && (
                        <button
                            type="submit"
                            name="remove"
                            value="true"
                            disabled={pending}
                            className="btn-ghost text-xs text-red-300"
                        >
                            Remover foto
                        </button>
                    )}
                </div>
                {error && <p className="text-xs text-red-400">{error}</p>}
            </form>
        </div>
    )
}
