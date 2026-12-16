import {
    fetchGameByNumero,
    fetchGameParticipantsForVoting,
    fetchGamePlayerNames,
    fetchGameTeamsWithElo,
    fetchGameVoteForVoter,
    fetchVoteResults,
    fetchVoterNames,
    fetchVotingSession,
    gameVoteHasBallots,
    getAllLeagues,
} from "@/app/lib/data";
import { isAdmin, resolveSessionVoterForGame } from "@/app/lib/authz";
import { formatFeeEuros, resolvePlayerFeeCents } from "@/app/lib/playerFee";
import { auth } from "@/auth";
import { notFound } from "next/navigation";
import VoteForm from "./VoteForm";

export const dynamic = 'force-dynamic';

export default async function VotePage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId: gameIdStr } = await params;
    const numero = Number(gameIdStr);
    if (isNaN(numero)) notFound();

    const authSession = await auth();
    const loginUrl = `/login?callbackUrl=${encodeURIComponent(`/vote/${gameIdStr}`)}`;

    const game = await fetchGameByNumero(numero);
    if (!game) notFound();

    const gameId = game.id as number;

    const [votingSession, playerNames, participants, teamsWithElo, voters, leagues] = await Promise.all([
        fetchVotingSession(gameId),
        fetchGamePlayerNames(gameId),
        fetchGameParticipantsForVoting(gameId),
        fetchGameTeamsWithElo(gameId),
        fetchVoterNames(gameId),
        getAllLeagues(),
    ]);

    const league = leagues.find(l => l.id === game.league_id);
    if (!league) notFound();
    const gameDetailUrl = `/dashboard/${league.slug}/games/${gameId}`;
    const playerFeeCents = resolvePlayerFeeCents(game, league);
    const feeLabel = formatFeeEuros(playerFeeCents);

    const isOpen = votingSession?.is_open ?? false;
    const hasResult = game.brancos_score != null && game.pretos_score != null;
    const voterSet = new Set(voters);

    const voterResolved = authSession?.user?.email
        ? resolveSessionVoterForGame(authSession, game.league_id, playerNames)
        : { ok: false as const, error: '' };
    const guestEligibleNames = participants.filter(p => !p.requiresLogin).map(p => p.name);
    const allRequireLogin =
        participants.length > 0 && participants.every(p => p.requiresLogin);
    const adminSession = isAdmin(authSession);

    let existingVote = null;
    if (voterResolved.ok) {
        existingVote = await fetchGameVoteForVoter(gameId, voterResolved.voterName);
    }
    const alreadyVoted = voterResolved.ok && gameVoteHasBallots(existingVote);

    let results = null;
    if (!isOpen && votingSession) {
        results = await fetchVoteResults(gameId);
    }

    return (
        <div className="min-h-screen flex flex-col items-center py-8 px-4">
            <div className="w-full max-w-md space-y-4">
                <div className="card p-4 text-center space-y-2">
                    <h1 className="text-lg font-bold">Jogo #{game.numero}</h1>
                    <p className="text-sm text-muted">
                        {new Date(game.date).toLocaleDateString('pt-PT')}
                    </p>
                    {hasResult && (
                        <>
                            <div className="flex items-center justify-center gap-4 text-2xl font-bold">
                                <span>Brancos</span>
                                <span>{game.brancos_score} - {game.pretos_score}</span>
                                <span>Pretos</span>
                            </div>
                            <p className="text-sm font-medium text-muted">
                                {game.brancos_score === game.pretos_score
                                    ? 'Empate'
                                    : game.brancos_score! > game.pretos_score! ? 'Vitória Brancos' : 'Vitória Pretos'}
                            </p>
                        </>
                    )}
                    {!hasResult && (
                        <p className="text-sm font-medium text-amber-400/90">⏳ Resultado por adicionar</p>
                    )}
                </div>

                {teamsWithElo && (
                    <div className="card p-4 space-y-2">
                        <h2 className="font-semibold text-center text-sm">Equipas</h2>
                        <div className="flex gap-3">
                            {[
                                { label: 'Brancos', players: teamsWithElo.brancos, avg: teamsWithElo.brancosAvg, header: 'team-brancos rounded-t-lg' },
                                { label: 'Pretos', players: teamsWithElo.pretos, avg: teamsWithElo.pretosAvg, header: 'team-pretos rounded-t-lg' },
                            ].map(team => (
                                <div key={team.label} className="flex-1 min-w-0">
                                    <div className={`text-center py-1.5 px-2 ${team.header}`}>
                                        <div className="font-bold text-xs">{team.label}</div>
                                        <div className="text-[10px] opacity-70">Elo: {team.avg}</div>
                                    </div>
                                    <div className="border border-white/10 border-t-0 rounded-b-lg divide-y divide-white/[0.06]">
                                        {team.players.map(p => (
                                            <div key={p.name} className="flex items-center gap-1 px-2 py-1.5 text-xs">
                                                <span className="flex-1 font-medium truncate">
                                                    {p.name}
                                                    {p.isCaptain && <span className="ml-0.5 text-yellow-500">©</span>}
                                                </span>
                                                <span className="text-muted tabular-nums">{p.elo}</span>
                                                {voterSet.has(p.name) && <span title="Votou" className="ml-0.5">🗳️</span>}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                        {(() => {
                            const diff = teamsWithElo.brancosAvg - teamsWithElo.pretosAvg;
                            const label = diff > 5 ? 'Brancos favoritos' : diff < -5 ? 'Pretos favoritos' : 'Equipas equilibradas';
                            return <p className="text-[10px] text-muted text-center">{label} ({Math.abs(diff)} pts diferença)</p>;
                        })()}
                    </div>
                )}

                {!votingSession ? (
                    <div className="card p-6 text-center text-muted">
                        Votação não disponível para este jogo.
                    </div>
                ) : isOpen ? (
                    adminSession && !voterResolved.ok ? (
                        <div className="card p-6 text-center space-y-2">
                            <p className="text-sm text-red-300">
                                O login admin não serve para votar. Sai da conta e entra com Google usando o Gmail do teu perfil de jogador.
                            </p>
                            {gameDetailUrl && (
                                <a href={gameDetailUrl} className="text-sm text-accent hover:underline">
                                    Voltar ao jogo
                                </a>
                            )}
                        </div>
                    ) : voterResolved.ok && alreadyVoted ? (
                        <div className="card p-6 text-center space-y-2">
                            <div className="text-3xl">🗳️</div>
                            <h2 className="font-semibold">Já votaste</h2>
                            <p className="text-sm text-muted">
                                O teu voto em <span className="font-medium text-[var(--foreground)]">{voterResolved.voterName}</span> está registado.
                            </p>
                        </div>
                    ) : voterResolved.ok ? (
                        <VoteForm
                            gameId={gameId}
                            voterName={voterResolved.voterName}
                            playerNames={playerNames}
                            ballotedVoters={voters}
                            gameDetailUrl={gameDetailUrl}
                            initialHasPaid={existingVote?.has_paid ?? false}
                            feeLabel={feeLabel}
                            loginUrl={loginUrl}
                        />
                    ) : allRequireLogin ? (
                        <div className="card p-6 text-center space-y-3">
                            <p className="text-sm text-muted">
                                Neste jogo, todos os jogadores têm Gmail no perfil. Inicia sessão para votar — ninguém pode votar por ti.
                            </p>
                            <a href={loginUrl} className="btn-primary inline-flex px-4 py-2 text-sm">
                                Entrar com Google
                            </a>
                        </div>
                    ) : guestEligibleNames.length > 0 ? (
                        <VoteForm
                            gameId={gameId}
                            guestEligibleNames={guestEligibleNames}
                            playerNames={playerNames}
                            ballotedVoters={voters}
                            gameDetailUrl={gameDetailUrl}
                            feeLabel={feeLabel}
                            loginUrl={loginUrl}
                        />
                    ) : (
                        <div className="card p-6 text-center space-y-2">
                            <p className="text-sm text-muted">Não há jogadores elegíveis para voto neste momento.</p>
                        </div>
                    )
                ) : results ? (
                    <div className="card p-4 space-y-4">
                        <h2 className="font-semibold text-center">Resultados da Votação</h2>
                        <p className="text-xs text-muted text-center">{results.totalVotes} voto{results.totalVotes !== 1 ? 's' : ''}</p>

                        {[
                            { label: '⭐ Melhor em Campo', data: results.bestPlayer },
                            { label: '⚡ Maior Desequilibrador', data: results.disruptor },
                            { label: '🧱 Maior Muralha', data: results.wall },
                            { label: '⚽ Melhor Golo', data: results.bestGoal },
                        ].map(cat => (
                            <div key={cat.label}>
                                <h3 className="text-sm font-medium mb-1">{cat.label}</h3>
                                {cat.data.length === 0 ? (
                                    <p className="text-xs text-muted">Sem votos</p>
                                ) : (
                                    <div className="space-y-1">
                                        {cat.data.map((entry, i) => (
                                            <div key={entry.name} className="flex items-center gap-2 text-sm">
                                                <span className={`font-medium ${i === 0 ? 'text-yellow-400' : ''}`}>
                                                    {i === 0 ? '🏆 ' : ''}{entry.name}
                                                </span>
                                                <span className="text-muted ml-auto">{entry.votes} voto{entry.votes !== 1 ? 's' : ''}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                ) : null}
            </div>
        </div>
    );
}