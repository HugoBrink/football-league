/**
 * One-time migration: attach existing tournament_mocamfe rows to cups records.
 * Run: npx tsx scripts/migrate-cups.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function computeTotalRounds(matches: { round: number }[]): number {
    const r1 = matches.filter(m => m.round === 1);
    if (r1.length === 0) return matches.length ? Math.max(...matches.map(m => m.round)) : 0;
    const totalSlots = r1.length * 2;
    return Math.max(Math.ceil(Math.log2(totalSlots)), Math.max(...matches.map(m => m.round)));
}

async function main() {
    const groups = await prisma.tournament_mocamfe.groupBy({
        by: ['league_id', 'season'],
    });

    for (const { league_id, season } of groups) {
        const matches = await prisma.tournament_mocamfe.findMany({
            where: { league_id, season },
            orderBy: [{ round: 'asc' }, { position: 'asc' }],
        });

        if (matches.length === 0) continue;

        const existing = await prisma.cups.findFirst({
            where: { league_id, edition: 1 },
        });

        const totalRounds = computeTotalRounds(matches);
        const finalMatch = matches
            .filter(m => m.round === totalRounds)
            .sort((a, b) => a.position - b.position)[0];

        const orphaned = matches.filter(m => m.round > totalRounds);
        if (orphaned.length > 0) {
            await prisma.tournament_mocamfe.deleteMany({
                where: { id: { in: orphaned.map(m => m.id) } },
            });
            console.log(`Removed ${orphaned.length} orphaned round(s) after final (league ${league_id})`);
        }

        const validMatches = matches.filter(m => m.round <= totalRounds);
        const isCompleted = !!(finalMatch?.winner_id && finalMatch.opponent_id);

        let cup = existing;
        if (!cup) {
            cup = await prisma.cups.create({
                data: {
                    league_id,
                    season,
                    name: 'Taça Mocamfe',
                    edition: 1,
                    status: isCompleted ? 'completed' : 'active',
                    winner_id: isCompleted ? finalMatch!.winner_id : null,
                    completed_at: isCompleted ? new Date() : null,
                },
            });
            console.log(`Created cup #${cup.id} for league ${league_id} season ${season}`);
        } else {
            await prisma.cups.update({
                where: { id: cup.id },
                data: {
                    status: isCompleted ? 'completed' : cup.status,
                    winner_id: isCompleted ? finalMatch!.winner_id : cup.winner_id,
                    completed_at: isCompleted && !cup.completed_at ? new Date() : cup.completed_at,
                },
            });
        }

        const needsCupId = validMatches.some(m => !(m as { cup_id?: number }).cup_id);
        if (needsCupId) {
            await prisma.tournament_mocamfe.updateMany({
                where: { league_id, season },
                data: { cup_id: cup!.id },
            });
            console.log(`Linked ${validMatches.length} matches to cup #${cup!.id}`);
        }
    }

    const stillMissing = await prisma.tournament_mocamfe.count({ where: { cup_id: 0 } });
    if (stillMissing > 0) {
        console.warn(`Warning: ${stillMissing} matches still have cup_id=0`);
    }
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());