// Thin client for the 8004scan API. Pro-tier access (500 req/min, 100k/day)
// is free for hackathon participants — apply via the Pro-Tier Upgrade form.
//
// Docs: https://8004scan.io/developers
// Base URL: https://api.8004scan.io/api/v1

import type { Agent, AgentCategory } from "../types/agent.js";

const BASE = "https://api.8004scan.io/api/v1";

export type RawAgent = {
  chainId: number;
  tokenId: string;
  owner: string;
  agentWallet?: string;
  uri?: string;
  capabilities?: { category: string; description?: string; pricingUsd?: number }[];
  reputation?: { score?: number; jobsCompleted?: number; successRate?: number; avgLatencyMs?: number };
  session?: { spendCapUsd?: number; allowlist?: string[]; expiresAt?: number };
};

function header(key?: string): Record<string, string> {
  const h: Record<string, string> = { "user-agent": "bnb-marketplace/1.0" };
  if (key) h["x-api-key"] = key;
  return h;
}

async function get<T>(path: string, key?: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: header(key) });
  if (!res.ok) throw new Error(`8004scan ${res.status} ${path}`);
  return (await res.json()) as T;
}

// Fetch agents by category. 8004scan indexes 200k+ agents on BSC across 26 chains.
export async function listAgentsByCategory(
  category: AgentCategory,
  opts: { chainId?: number; limit?: number; apiKey?: string } = {},
): Promise<Agent[]> {
  const chainId = opts.chainId ?? 56; // BSC mainnet
  const limit = opts.limit ?? 50;
  const data = await get<{ agents: RawAgent[] }>(
    `/agents?chainId=${chainId}&category=${encodeURIComponent(category)}&limit=${limit}`,
    opts.apiKey,
  );
  return data.agents.map(toAgent).filter((a): a is Agent => a !== null);
}

export async function getAgent(
  chainId: number,
  tokenId: string,
  key?: string,
): Promise<Agent | null> {
  try {
    const raw = await get<RawAgent>(`/agents/${chainId}/${tokenId}`, key);
    return toAgent(raw);
  } catch {
    return null;
  }
}

// Semantic search across all categories — useful for "find me a yield agent
// that handles stablecoins on BSC testnet".
export async function semanticSearch(
  q: string,
  opts: { limit?: number; apiKey?: string } = {},
): Promise<Agent[]> {
  const data = await get<{ agents: RawAgent[] }>(
    `/agents/search/semantic?q=${encodeURIComponent(q)}&limit=${opts.limit ?? 20}`,
    opts.apiKey,
  );
  return data.agents.map(toAgent).filter((a): a is Agent => a !== null);
}

function toAgent(raw: RawAgent): Agent | null {
  if (!raw.tokenId || !raw.owner) return null;
  return {
    chainId: raw.chainId,
    tokenId: raw.tokenId,
    owner: raw.owner as `0x${string}`,
    agentWallet: (raw.agentWallet ?? raw.owner) as `0x${string}`,
    uri: raw.uri ?? "",
    capabilities: (raw.capabilities ?? []).map((c) => ({
      category: (c.category as AgentCategory) ?? "rebalancing",
      description: c.description ?? "",
      pricingUsd: c.pricingUsd ?? 0,
      avgCycleMs: 60_000,
    })),
    reputation: {
      score: raw.reputation?.score ?? 0,
      jobsCompleted: raw.reputation?.jobsCompleted ?? 0,
      successRate: raw.reputation?.successRate ?? 0,
      avgLatencyMs: raw.reputation?.avgLatencyMs ?? 0,
    },
    session: {
      spendCapUsd: raw.session?.spendCapUsd ?? 0,
      allowlist: (raw.session?.allowlist ?? []) as `0x${string}`[],
      expiresAt: raw.session?.expiresAt ?? 0,
    },
  };
}

export const EIGHT004SCAN_RATE = {
  anonymous: { perMin: 30, perDay: 1_000 },
  free: { perMin: 600, perDay: 100_000 },
  pro: { perMin: 3_000, perDay: 3_000_000 },
} as const;