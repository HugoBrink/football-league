import Table from "@/app/components/Table";
import { fetchPlayers, getLeagueBySlug } from "@/app/lib/data";
import Add from "@/app/components/Add";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import AdminMenu from "./AdminMenu";
import { leagueTheme } from "@/app/components/leagueTheme";
import { isAdmin } from "@/app/lib/authz";

export default async function LeagueDashboard({ params }: { params: Promise<{ league: string }> }) {
    const { league: leagueSlug } = await params;
    const league = await getLeagueBySlug(leagueSlug);
    if (!league) notFound();

    const [players, session] = await Promise.all([
        fetchPlayers(league.current_season, league.id),
        auth()
    ]);

    const theme = leagueTheme(leagueSlug);

    return (
        <div>
            <div
                className="card p-4 sm:p-5 mb-2 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-white/10"
                style={{ borderColor: theme.accentMuted, boxShadow: `0 8px 32px rgba(0,0,0,0.35), inset 0 1px 0 ${theme.accentMuted}` }}
            >
                <div className="gap-1 flex flex-col sm:items-start items-start w-full sm:w-auto">
                    <p className="text-[10px] uppercase tracking-widest font-bold text-white/40">Classificação</p>
                    <h1 className="page-title">{league.name}</h1>
                    <p className="text-sm text-muted">Season {league.current_season} · {players.length} jogadores</p>
                </div>
                <div className="flex items-center gap-2">
                    <Add type="players" leagueSlug={leagueSlug} />
                    <Add type="games" leagueSlug={leagueSlug} />
                    {isAdmin(session) && (
                        <AdminMenu
                            leagueSlug={leagueSlug}
                            currentSeason={league.current_season}
                            defaultPlayerFeeCents={league.default_player_fee_cents}
                        />
                    )}
                </div>
            </div>
            <Table players={players} leagueSlug={leagueSlug} />
        </div>
    );
}
