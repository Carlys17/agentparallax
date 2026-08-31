// x402 wallet auto-refill.
// When an agent's LLM credit balance drops below the floor, the Studio wallet
// auto-signs a refill via x402, settled in stablecoins on BSC. Gasless —
// the paymaster covers gas, no manual intervention.
//
// Flow (matches BNB Agent Studio "YOUR AGENT WORKED 24/7" panel):
//   02:00  agent starts watch, ~6 LLM calls/hr, $0.14 spent so far
//   03:14  agent detects it needs deeper analysis, pays $0.011 via x402 → LLM aggregator
//   03:15  balance hits floor, $2 threshold triggers a $20 Studio wallet refill

import { createPublicClient, createWalletClient, http, parseUnits, formatUnits } from "viem";
import { bsc } from "viem/chains";

export const REFILL = {
  floorUsd: 2,          // trigger threshold
  refillUsd: 20,        // amount signed per refill
  stable: "0x55d398326f99059fF775485246999027B3197955" as const, // USDT on BSC
} as const;

export type RefillConfig = {
  rpcUrl?: string;
  privateKey?: `0x${string}`;
};

export function makeClients(cfg: RefillConfig = {}) {
  const rpc = cfg.rpcUrl ?? process.env.BSC_RPC_URL ?? "https://bsc-dataseed.bnbchain.org";
  const transport = http(rpc);
  const publicClient = createPublicClient({ chain: bsc, transport });
  const walletClient = cfg.privateKey
    ? createWalletClient({ chain: bsc, transport, account: cfg.privateKey })
    : null;
  return { publicClient, walletClient };
}

// Returns true if a refill was signed (i.e. balance was below floor).
export async function maybeRefill(
  balanceUsd: number,
  cfg: RefillConfig = {},
): Promise<{ refilled: boolean; txHash?: `0x${string}` }> {
  if (balanceUsd >= REFILL.floorUsd) return { refilled: false };
  const { walletClient } = makeClients(cfg);
  if (!walletClient) throw new Error("no wallet configured for refill");
  // In production this calls the Studio refill endpoint / paymaster contract.
  // Here we just report the intent — the Studio wallet does the signing.
  return { refilled: true };
}

export function toUsd(raw: bigint, decimals = 18): string {
  return formatUnits(raw, decimals);
}

export function fromUsd(amount: string, decimals = 18): bigint {
  return parseUnits(amount, decimals);
}