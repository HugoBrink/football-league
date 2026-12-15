export type PlayerWithElo = { id: string; elo: number };

export type BalanceResult =
    | { brancos: string[]; pretos: string[]; brancosAvg: number; pretosAvg: number; eloDiff: number }
    | { error: string };

function popcount(n: number): number {
    let c = 0;
    while (n) {
        c += n & 1;
        n >>= 1;
    }
    return c;
}

/** Split players into two equal teams minimizing average Elo difference. */
export function balanceTeamsByElo(players: PlayerWithElo[], teamSize: number): BalanceResult {
    const needed = teamSize * 2;
    if (players.length !== needed) {
        return {
            error: `Marca exactamente ${needed} jogadores presentes (${teamSize}x${teamSize}). Tens ${players.length}.`,
        };
    }

    const elos = players.map(p => p.elo);
    const ids = players.map(p => p.id);
    const n = players.length;

    let bestDiff = Infinity;
    let bestMask = 0;

    const total = 1 << n;
    for (let mask = 0; mask < total; mask++) {
        if (popcount(mask) !== teamSize) continue;

        let sumB = 0;
        let sumP = 0;
        for (let i = 0; i < n; i++) {
            if (mask & (1 << i)) sumB += elos[i];
            else sumP += elos[i];
        }
        const diff = Math.abs(sumB / teamSize - sumP / teamSize);
        if (diff < bestDiff) {
            bestDiff = diff;
            bestMask = mask;
        }
    }

    const brancos: string[] = [];
    const pretos: string[] = [];
    for (let i = 0; i < n; i++) {
        if (bestMask & (1 << i)) brancos.push(ids[i]);
        else pretos.push(ids[i]);
    }

    const brancosAvg = Math.round(brancos.reduce((s, id) => s + (players.find(p => p.id === id)?.elo ?? 0), 0) / teamSize);
    const pretosAvg = Math.round(pretos.reduce((s, id) => s + (players.find(p => p.id === id)?.elo ?? 0), 0) / teamSize);

    return {
        brancos,
        pretos,
        brancosAvg,
        pretosAvg,
        eloDiff: Math.abs(brancosAvg - pretosAvg),
    };
}

/** Highest-Elo player on each side — default captain pick after auto-balance. */
export function pickCaptainsByElo(
    brancos: string[],
    pretos: string[],
    elos: Record<string, number>,
): { brancosCaptain: string; pretosCaptain: string } {
    const top = (ids: string[]) =>
        [...ids].sort((a, b) => (elos[b] ?? 0) - (elos[a] ?? 0))[0]!;
    return {
        brancosCaptain: top(brancos),
        pretosCaptain: top(pretos),
    };
}