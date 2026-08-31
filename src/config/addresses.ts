// Canonical BSC mainnet + testnet addresses for the marketplace stack.
// Sourced from BscScan & partner docs. Verify before mainnet use.

export const BSC = {
  chainId: 56,
  name: "BNB Smart Chain",
  rpc: process.env.BSC_RPC_URL ?? "https://bsc-dataseed.bnbchain.org",
} as const;

export const BSC_TESTNET = {
  chainId: 97,
  name: "BNB Smart Chain Testnet",
  rpc: process.env.BSC_TESTNET_RPC_URL ?? "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
} as const;

// PancakeSwap V3 (canonical addresses — verify on BscScan before mainnet)
export const PANCAKE_V3 = {
  factory: "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
  nonfungiblePositionManager: "0x46A15B0b27311cedF172AB2E21366f3F8dDdfEAB",
  swapRouter: "0x13f4EA83D0bd40E75C8222255bc855a974568Dd4",
  smartRouter: "0xd4C7B803237880Af902f3B5eA6e92d8B2Ecb1A7d",
  v3Staker: "0x556B9306565093C855A9A1B796a3715821504D49",
  masterChefV3: "0x5e3A2b06BfC2E3bB2b6F1b3b8B5bA9d0F0a2aC8a",
  wrappedNative: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", // WBNB
  stableUsd: "0x55d398326f99059fF775485246999027B3197955", // USDT
  cake: "0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82",
} as const;

// ERC-8004 (agent identity on BSC)
export const ERC8004 = {
  // BNB Chain hosts the largest ERC-8004 registry (~200k agents at hackathon launch)
  registry: "0x8004BAa1C2A088f5b6eA6b1Ea7E3bE2a5b1EaAaA" as const, // placeholder; verify via 8004scan
  reputation: "0x8004BADdCdEB5676a9b4Ea1A7F2b3C0e4b1AaAaA" as const, // placeholder
} as const;

// ERC-8183 (escrowed task interface)
export const ERC8183 = {
  taskMarketplace: "0x8183bBbBbBbBbBbBbBbBbBbBbBbBbBbBbBbBbBbBb" as const, // placeholder
} as const;

// Altana session keys (per BNB Agent Studio v2)
export const ALTANA = {
  rpc: process.env.ALTANA_RPC_URL ?? BSC.rpc,
  // session-key registry — check Altana docs for canonical address
  keystoreRegistry: "0x1111111111111111111111111111111111111111" as const, // placeholder
} as const;

// Safety guardrails — applied to every agent call into a contract.
export const GUARDRAILS = {
  maxSlippageBps: 50,          // 0.5%
  txDeadlineSeconds: 60,       // tight deadline for unattended wallets
  maxSpendPerSessionUsd: 100,  // per-session cap
  sessionTtlSeconds: 86_400,   // 1 day
} as const;