// Yield Optimisation module.
//
// A yield agent routes liquidity to wherever the APR is highest across
// PancakeSwap farms, Venus lending, and Staked BNB. It monitors in
// real-time and migrates when the gap exceeds a threshold.
//
// Scoring: TVL * APR * recency — higher score = better to deploy to now.

export type Farm = {
  pid: number;
  address: `0x${string}`;
  token: { symbol: string; address: `0x${string}` };
  tvlUsd: number;
  apr: number;           // annualized, 0..1
  cakeApr: number;      // CAKE reward portion
  lastUpdated: number;
};

export type YieldRanking = {
  farm: Farm;
  score: number;        // composite: tvl * apr * recency
  deltaApr: number;     // apr improvement vs current position
  migrationCostUsd: number;
};

// In production this reads onchain via the PancakeSwap MasterChefV3 / Venus / Staking contracts.
// Here we model the scoring logic so it's ready to wire up.
export function scoreFarm(farm: Farm, currentApr = 0): YieldRanking {
  const recencyScore = Math.max(0, 1 - (Date.now() - farm.lastUpdated) / 86_400_000); // decays over 24h
  const score = farm.tvlUsd * farm.apr * recencyScore;
  return {
    farm,
    score,
    deltaApr: farm.apr - currentApr,
    migrationCostUsd: 20, // gas estimate; in production compute from multicall
  };
}

export function shouldMigrate(
  best: YieldRanking,
  currentApr: number,
  thresholdBps = 50, // migrate when delta > 0.5%
): boolean {
  return best.deltaApr > thresholdBps / 10_000;
}

export async function* rankFarms(
  farms: Farm[],
  currentApr = 0,
): AsyncGenerator<YieldRanking> {
  const scored = farms.map((f) => scoreFarm(f, currentApr));
  scored.sort((a, b) => b.score - a.score);
  for (const s of scored) yield s;
}