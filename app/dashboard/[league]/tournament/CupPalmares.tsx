import { Trophy } from 'lucide-react';
import Link from 'next/link';
import { Cup } from '@/app/lib/tournament';

type Props = {
    cups: Cup[];
    leagueSlug: string;
    playerNames: Map<string, string>;
    viewingCupId?: number;
};

export default function CupPalmares({ cups, leagueSlug, playerNames, viewingCupId }: Props) {
    if (cups.length === 0) return null;

    return (
        <section className="border rounded-lg bg-white p-4 space-y-3">
            <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-yellow-500" />
                Palmarés
            </h3>
            <ul className="divide-y">
                {cups.map(cup => {
                    const winner =
                        cup.winner_id != null
                            ? playerNames.get(String(cup.winner_id)) ?? '?'
                            : '—';
                    const completedYear = cup.completed_at
                        ? new Date(cup.completed_at).toLocaleDateString('pt-PT', {
                              year: 'numeric',
                              month: 'short',
                          })
                        : null;
                    const isViewing = viewingCupId === cup.id;

                    return (
                        <li key={cup.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <p className="font-medium text-gray-900">
                                    {cup.name}
                                    <span className="text-gray-500 font-normal text-sm ml-2">
                                        Edição {cup.edition}
                                    </span>
                                </p>
                                <p className="text-sm text-gray-600">
                                    {cup.status === 'completed' ? (
                                        <>
                                            🏆 {winner}
                                            {completedYear ? ` · ${completedYear}` : ''}
                                        </>
                                    ) : (
                                        <span className="text-amber-700">Em curso</span>
                                    )}
                                </p>
                            </div>
                            <Link
                                href={`/dashboard/${leagueSlug}/tournament?cup=${cup.id}`}
                                className={`text-sm px-3 py-1 rounded-md border transition-colors ${
                                    isViewing
                                        ? 'bg-gray-100 border-gray-300 text-gray-900'
                                        : 'border-gray-200 text-blue-600 hover:bg-blue-50'
                                }`}
                            >
                                {isViewing ? 'A ver' : 'Ver bracket'}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}