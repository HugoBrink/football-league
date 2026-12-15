import { AggregatedPlayer } from "@/app/lib/definitions";
import PlayerLink from "@/app/components/PlayerLink";

const LEAGUE_COLORS: Record<string, string> = {
    porto: 'bg-blue-500/20 text-blue-300 border border-blue-500/30',
    lisboa: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
};

export default function GlobalTable({ standings }: { standings: AggregatedPlayer[] }) {
    return (
        <div className="mt-6">
            <div className="inline-block min-w-full align-middle">
                <div className="data-table-wrap py-2 sm:py-4 cursor-default overflow-x-auto">
                    <table className="data-table">
                        <thead>
                            <tr>
                                <th scope="col" className="sm:pl-6 pl-3 py-3">#</th>
                                <th scope="col"><div className="mobile-row">Nome</div></th>
                                <th scope="col"><div className="mobile-row">Ligas</div></th>
                                <th scope="col" className="mobile-row">
                                    <span className="hidden sm:inline">Pontos</span>
                                    <span className="sm:hidden">P</span>
                                </th>
                                <th scope="col"><div className="mobile-row"><span className="hidden sm:inline">Jogos</span><span className="sm:hidden">J</span></div></th>
                                <th scope="col"><div className="mobile-row"><span className="hidden sm:inline">Vitórias</span><span className="sm:hidden">V</span></div></th>
                                <th scope="col"><div className="mobile-row"><span className="hidden sm:inline">Derrotas</span><span className="sm:hidden">D</span></div></th>
                                <th scope="col"><div className="mobile-row"><span className="hidden sm:inline">Empates</span><span className="sm:hidden">E</span></div></th>
                                <th scope="col"><div className="mobile-row"><span className="hidden sm:inline">Dif. Golos</span><span className="sm:hidden">DG</span></div></th>
                                <th scope="col" className="pr-4"><div className="mobile-row"><span className="hidden sm:inline">% Vitórias</span><span className="sm:hidden">%V</span></div></th>
                            </tr>
                        </thead>
                        <tbody>
                            {standings.map((player, index) => (
                                <tr key={player.name}>
                                    <td className="whitespace-nowrap py-3 sm:pl-6 pl-3 font-bold text-muted">{index + 1}</td>
                                    <td className="whitespace-nowrap py-3 pr-3">
                                        <PlayerLink name={player.name} leagueSlug={player.leagues[0]} size="sm" />
                                    </td>
                                    <td className="whitespace-nowrap py-3 px-2">
                                        <div className="flex flex-wrap gap-1">
                                            {player.leagues.map(l => (
                                                <span key={l} className={`px-2 py-0.5 rounded-lg text-xs font-medium ${LEAGUE_COLORS[l] ?? 'bg-white/10 text-muted'}`}>
                                                    {l.charAt(0).toUpperCase() + l.slice(1)}
                                                </span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="whitespace-nowrap px-2 py-3 font-semibold text-accent">{player.points}</td>
                                    <td className="whitespace-nowrap py-3 px-2 tabular-nums">{player.games}</td>
                                    <td className="whitespace-nowrap py-3 px-2 tabular-nums">{player.wins}</td>
                                    <td className="whitespace-nowrap py-3 px-2 tabular-nums">{player.losses}</td>
                                    <td className="whitespace-nowrap py-3 px-2 tabular-nums">{player.draws}</td>
                                    <td className="whitespace-nowrap py-3 px-2 tabular-nums">{player.goals_diff}</td>
                                    <td className="whitespace-nowrap py-3 pr-4 tabular-nums text-muted">
                                        {player.wins && player.games ? (player.wins / player.games * 100).toFixed(2) + '%' : '0.00%'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}