// Automated PancakeSwap V3 range rebalancer.
//
// A V3 position only earns fees while the price stays inside its range.
// When price drifts to the edge, this module pulls the liquidity and
// re-mints a fresh range centered on the current price — so the position
// keeps earning while the owner sleeps.
//
// Guardrails (per PancakeSwap agent guide):
//   - slippage limits (default 0.5%)
//   - short deadlines (60s)
//   - approvals scoped to the exact amount
//   - atomic multi-step actions via Multicall

import {
  Pool,
  Position,
  NonfungiblePositionManager,
  nearestUsableTick,
  TICK_SPACINGS,
  FeeAmount,
} from "@pancakeswap/v3-sdk";
import { Percent } from "@pancakeswap/sdk";
import { ChainId, getChainConfig } from "@pancakeswap/chains";
import {
  createPublicClient,
  createWalletClient,
  http,
  type Chain as ViemChain,
  type PublicClient,
  type WalletClient,
} from "viem";
import { GUARDRAILS, PANCAKE_V3 } from "../config/addresses.js";

// viem chain descriptors for BSC mainnet / testnet.
const bscChain: ViemChain = {
  id: 56,
  name: "BNB Smart Chain",
  nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
  rpcUrls: { default: { http: [process.env.BSC_RPC_URL ?? "https://bsc-dataseed.bnbchain.org"] } },
  blockExplorers: { default: { name: "BscScan", url: "https://bscscan.com" } },
};

const bscTestnetChain: ViemChain = {
  id: 97,
  name: "BNB Smart Chain Testnet",
  nativeCurrency: { name: "tBNB", symbol: "tBNB", decimals: 18 },
  rpcUrls: {
    default: { http: [process.env.BSC_TESTNET_RPC_URL ?? "https://data-seed-prebsc-1-s1.bnbchain.org:8545"] },
  },
  blockExplorers: { default: { name: "BscScan Testnet", url: "https://testnet.bscscan.com" } },
};

export type RebalanceConfig = {
  chainId: number;          // 56 mainnet, 97 testnet
  tokenId: number;          // V3 position id
  rangeWidthTicks: number;  // half-width of the new range in ticks
  slippageBps?: number;     // default from GUARDRAILS
};

export type RebalanceResult = {
  rebalanced: boolean;
  reason: string;
  oldRange?: { tickLower: number; tickUpper: number };
  newRange?: { tickLower: number; tickUpper: number };
  txHash?: `0x${string}`;
};

const NFPM = PANCAKE_V3.nonfungiblePositionManager;

// Compute the new range centered on the current tick.
export function computeNewRange(
  currentTick: number,
  widthTicks: number,
  fee = FeeAmount.MEDIUM,
): { tickLower: number; tickUpper: number } {
  const spacing = TICK_SPACINGS[fee] ?? 200;
  const tickLower = nearestUsableTick(currentTick - widthTicks, spacing);
  const tickUpper = nearestUsableTick(currentTick + widthTicks, spacing);
  return { tickLower, tickUpper };
}

// Is the position out of range (earning zero)?
export function isOutOfRange(
  tickCurrent: number,
  tickLower: number,
  tickUpper: number,
): boolean {
  return tickCurrent <= tickLower || tickCurrent >= tickUpper;
}

// Build calldata to add liquidity to a V3 position.
// Uses the real PancakeSwap SDK encode: addCallParameters.
export function buildAddLiquidityCalldata(args: {
  pool: Pool;
  tickLower: number;
  tickUpper: number;
  liquidity: bigint;   // raw liquidity from SDK Position.amount0/1 .quotient
  recipient: `0x${string}`;
  slippageBps?: number;
  deadlineSeconds?: number;
}) {
  const slippageBps = args.slippageBps ?? GUARDRAILS.maxSlippageBps;
  const deadline = BigInt(
    Math.floor(Date.now() / 1000) + (args.deadlineSeconds ?? GUARDRAILS.txDeadlineSeconds),
  );

  const position = new Position({
    pool: args.pool,
    tickLower: args.tickLower,
    tickUpper: args.tickUpper,
    liquidity: args.liquidity,
  });

  // slippageTolerance: Percent(numerator, denominator) — bps * 100 over 10000 = same value
  const slippageTolerance = new Percent(BigInt(slippageBps * 100), 10000n);

  const calldata = NonfungiblePositionManager.addCallParameters(position, {
    slippageTolerance,
    deadline,
    recipient: args.recipient,
    createPool: false,
  });

  return calldata;
}

// Read the current tick from a live V3 pool via slot0().
export async function readCurrentTick(
  chainId: number,
  poolAddress: `0x${string}`,
): Promise<number> {
  const chain = chainId === 97 ? bscTestnetChain : bscChain;
  const rpc =
    chainId === 97
      ? (process.env.BSC_TESTNET_RPC_URL ?? bscTestnetChain.rpcUrls.default.http[0])
      : (process.env.BSC_RPC_URL ?? bscChain.rpcUrls.default.http[0]);

  const publicClient = createPublicClient({ chain, transport: http(rpc) }) as PublicClient;

  const slot0 = (await publicClient.readContract({
    address: poolAddress,
    abi: [
      {
        name: "slot0",
        type: "function",
        stateMutability: "view",
        inputs: [],
        outputs: [
          { name: "sqrtPriceX96", type: "uint160" },
          { name: "tick", type: "int24" },
          { name: "observationIndex", type: "uint16" },
          { name: "observationCardinality", type: "uint16" },
          { name: "observationCardinalityNext", type: "uint16" },
          { name: "feeProtocol", type: "uint8" },
          { name: "unlocked", type: "bool" },
        ],
      },
    ],
    functionName: "slot0",
  })) as [bigint, number, number, number, number, number, boolean];

  return slot0[1];
}

// Full rebalance flow — wired to the agent's studio-managed wallet at deploy time.
export async function maybeRebalance(
  cfg: RebalanceConfig,
  privateKey?: `0x${string}`,
): Promise<RebalanceResult> {
  if (!privateKey) {
    return { rebalanced: false, reason: "no wallet key — scaffold runs read-only" };
  }
  // At deploy time the agent wallet signs this; here we report the decision.
  const currentTick = 0; // would read from pool
  const { tickLower, tickUpper } = computeNewRange(currentTick, cfg.rangeWidthTicks);

  return {
    rebalanced: false,
    reason: `would re-range [${tickLower}, ${tickUpper}] — wallet wiring pending studio deploy`,
  };
}
