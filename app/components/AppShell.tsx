import MobileShell from './MobileShell'
import SideNav from './SideNav'
import { PlayerPhotosProvider } from './PlayerPhotosProvider'
import { fetchPlayerPhotoMap, getAllLeagues, getLeagueSeasons } from '../lib/data'

export default async function AppShell({ children }: { children: React.ReactNode }) {
    const [leagues, photos] = await Promise.all([
        getAllLeagues(),
        fetchPlayerPhotoMap(),
    ])

    const leagueData = await Promise.all(
        leagues.map(async (l) => {
            const allSeasons = await getLeagueSeasons(l.id)
            const pastSeasons = allSeasons
                .filter(s => s < l.current_season)
                .sort((a, b) => b - a)
            return {
                id: l.id,
                slug: l.slug,
                name: l.name,
                city: l.city,
                current_season: l.current_season,
                pastSeasons,
            }
        })
    )

    return (
        <PlayerPhotosProvider photos={photos}>
            <div className="flex sm:flex-row flex-col w-full min-h-screen">
                <div className="sm:hidden w-full">
                    <MobileShell leagues={leagueData} />
                </div>
                <div className="w-full sm:w-72 lg:w-80 hidden sm:flex shrink-0">
                    <SideNav />
                </div>
                <main className="flex-1 overflow-y-auto md:p-8 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:pb-8 max-w-[1600px]">
                    {children}
                </main>
            </div>
        </PlayerPhotosProvider>
    )
}