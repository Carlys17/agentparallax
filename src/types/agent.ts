// Common types for the marketplace.
//
// An Agent is any entity registered under ERC-8004 on BSC.
// Every agent has a wallet, an identity (tokenId on the registry),
// a declared capability set, and a performance record.

export type AgentCategory =
  | "rebalancing"      // Manages LP ranges, resets positions automatically
  | "grid_trading"     // Places and manages automated grid orders
  | "yield_optimization" // Routes liquidity to the highest available APR
  | "health_factor";   // Protects lending positions from liquidation

export const CATEGORIES: AgentCategory[] = [
  "rebalancing",
  "grid_trading",
  "yield_optimization",
  "health_factor",
];

export const CATEGORY_LABELS: Record<AgentCategory, string> = {
  rebalancing: "Rebalancing",
  grid_trading: "Grid Trading",
  yield_optimization: "Yield Optimisation",
  health_factor: "Health Factor Monitoring",
};

export type AgentCapability = {
  category: AgentCategory;
  description: string;
  pricingUsd: number;       // cost per activation, in USD-equivalent
  avgCycleMs: number;      // how often the agent acts
};

export type Agent = {
  chainId: number;
  tokenId: string;          // ERC-8004 tokenId
  owner: `0x${string}`;     // owner EOA / multisig
  agentWallet: `0x${string}`; // agent's own wallet (per Altana / Trust Wallet AgentKit)
  uri: string;              // metadata URI (agent card)
  capabilities: AgentCapability[];
  // Performance record (sourced from onchain reputation + off-chain attestations)
  reputation: {
    score: number;          // 0-1000, weighted
    jobsCompleted: number;
    successRate: number;    // 0..1
    avgLatencyMs: number;
  };
  // Session key parameters (Altana-style, registered onchain)
  session: {
    spendCapUsd: number;
    allowlist: `0x${string}`[]; // contract addresses the agent may call
    expiresAt: number;           // unix seconds
  };
};

export type MarketSignal = {
  agent: Agent;
  // computed signal: how good this agent looks right now for the given category
  rank: number;
  reason: string;
};