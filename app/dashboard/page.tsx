import { getAllLeagues } from "../lib/data";
import Link from "next/link";
import { Globe, MapPin } from "lucide-react";
import { leagueTheme } from "../components/leagueTheme";

export const dynamic = 'force-dynamic';

export default async function DashboardLanding() {
    const leagues = await getAllLeagues();

    return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8 px-2">
            <div className="text-center">
                <h1 className="page-title text-3xl">Grupeta do Futebol</h1>
                <p className="text-muted mt-2">Escolhe a tua liga</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 w-full max-w-lg">
                {leagues.map(league => {
                    const theme = leagueTheme(league.slug);
                    return (
                        <Link
                            key={league.slug}
                            href={`/dashboard/${league.slug}`}
                            className="card flex flex-col items-center gap-3 p-8 transition-all hover:scale-[1.01] hover:shadow-glow border-white/10"
                        >
                            <div
                                className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg"
                                style={{ background: theme.gradient }}
                            >
                                <MapPin className="w-7 h-7 text-white" />
                            </div>
                            <span className="text-xl font-bold tracking-tight">{league.name}</span>
                            <span className="text-sm text-muted">{league.city}</span>
                            <span
                                className="text-xs px-3 py-1 rounded-full font-semibold border"
                                style={{
                                    color: theme.accent,
                                    borderColor: theme.accentMuted,
                                    backgroundColor: theme.accentMuted,
                                }}
                            >
                                Season {league.current_season}
                            </span>
                        </Link>
                    );
                })}
            </div>
            <Link
                href="/dashboard/geral"
                className="btn-ghost text-sm text-accent gap-2"
            >
                <Globe className="w-4 h-4" />
                Ver classificação geral
            </Link>
        </div>
    );
}