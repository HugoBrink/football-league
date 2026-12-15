import Link from 'next/link'
import PlayerLink from './PlayerLink'

type Props = {
    game: {
        id: number
        numero: number
        date: Date | string
        brancos_score: number | null
        pretos_score: number | null
        brancos_captain?: string | null
        pretos_captain?: string | null
    }
    capBrancos: string
    capPretos: string
    leagueSlug: string
}

export default function GameMatchCard({ game, capBrancos, capPretos, leagueSlug }: Props) {
    const hasResult = game.brancos_score != null && game.pretos_score != null
    const isDraw = hasResult && game.brancos_score === game.pretos_score
    const brancosWon = hasResult && game.brancos_score! > game.pretos_score!
    const pretosWon = hasResult && game.pretos_score! > game.brancos_score!

    const dateLabel = new Date(game.date).toLocaleDateString('pt-PT', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    })

    return (
        <Link href={`/dashboard/${leagueSlug}/games/${game.id}`} className="group block">
            <article className="card overflow-hidden transition duration-300 group-hover:scale-[1.02] group-hover:shadow-[0_12px_40px_rgba(61,139,253,0.15)] group-active:scale-[0.99]">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.06] bg-gradient-to-r from-violet-500/10 via-transparent to-cyan-500/10">
                    <span className="text-xs font-bold uppercase tracking-widest text-violet-300/90">
                        Jogo #{game.numero}
                    </span>
                    <span className="text-xs text-muted capitalize">{dateLabel}</span>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-stretch min-h-[7.5rem]">
                    {/* Brancos */}
                    <div
                        className={`flex flex-col items-center justify-center gap-2 p-3 bg-gradient-to-br from-white/15 to-white/5 border-r border-white/10 transition ${brancosWon ? 'ring-inset ring-2 ring-emerald-400/50' : ''}`}
                    >
                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">Brancos</span>
                        {capBrancos !== '-' ? (
                            <PlayerLink name={capBrancos} leagueSlug={leagueSlug} size="xs" className="justify-center max-w-full" />
                        ) : (
                            <span className="text-xs text-muted">—</span>
                        )}
                        {hasResult && (
                            <span className={`text-3xl font-black tabular-nums ${pretosWon && !isDraw ? 'text-white/40' : 'text-white'}`}>
                                {game.brancos_score}
                            </span>
                        )}
                    </div>

                    {/* VS / score pending */}
                    <div className="flex flex-col items-center justify-center px-2 sm:px-4 bg-[var(--surface)]">
                        {hasResult ? (
                            <span className="text-[10px] font-bold text-muted">FT</span>
                        ) : (
                            <>
                                <span className="text-2xl animate-pulse">⚽</span>
                                <span className="text-[10px] font-semibold text-amber-400/90 mt-1 whitespace-nowrap">A jogar</span>
                            </>
                        )}
                    </div>

                    {/* Pretos */}
                    <div
                        className={`flex flex-col items-center justify-center gap-2 p-3 bg-gradient-to-br from-zinc-950 to-zinc-900 border-l border-white/10 transition ${pretosWon ? 'ring-inset ring-2 ring-emerald-400/40' : ''}`}
                    >
                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-white/35">Pretos</span>
                        {capPretos !== '-' ? (
                            <PlayerLink name={capPretos} leagueSlug={leagueSlug} size="xs" className="justify-center max-w-full" />
                        ) : (
                            <span className="text-xs text-muted">—</span>
                        )}
                        {hasResult && (
                            <span className={`text-3xl font-black tabular-nums ${brancosWon && !isDraw ? 'text-white/40' : 'text-white'}`}>
                                {game.pretos_score}
                            </span>
                        )}
                    </div>
                </div>

                {isDraw && (
                    <div className="text-center text-[10px] font-semibold text-amber-400/80 py-1 bg-amber-500/10 border-t border-amber-500/20">
                        Empate
                    </div>
                )}
            </article>
        </Link>
    )
}