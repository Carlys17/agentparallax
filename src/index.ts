// AgentParallax — public entry point.
//
// Build the Era: the discovery layer for BNB Chain's AI agents.
// Four categories, all first-class: Rebalancing, Grid Trading,
// Yield Optimisation, Health Factor Monitoring.

export * from "./types/agent.js";
export * from "./config/addresses.js";
export { listAgentsByCategory, getAgent, semanticSearch } from "./clients/eight004scan.js";
export { judgeAgents } from "./llm/cap-judge.js";
export { grantSession, revokeSession, mayCall, getSession } from "./wallet/session.js";
export { maybeRefill, REFILL } from "./payments/x402-refill.js";
export { maybeRebalance } from "./pancake/rebalancer.js";
export { initGrid, getGrid, fillOrder, cancelGrid, gridPnL } from "./pancake/grid-trading.js";
export { scoreFarm, shouldMigrate, rankFarms } from "./pancake/yield-optimiser.js";
export { assessHealth, healthColor } from "./pancake/health-factor.js";
export { app } from "./api/server.js";