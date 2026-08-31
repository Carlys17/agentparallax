// Health Factor Monitoring module.
//
// Protects lending positions from liquidation on Venus (BEP-20 lending).
// Monitors health factor in real-time; triggers a top-up or repayment
// when the factor drops below the safe threshold (typically 1.1).

export type LendingPosition = {
  address: `0x${string}`;
  collateral: { symbol: string; address: `0x${string}`; amount: bigint; priceUsd: number };
  borrow: { symbol: string; address: `0x${string}`; amount: bigint; priceUsd: number };
  healthFactor: number;   // HF > 1 = solvent, HF < 1 = liquidatable
  liquidationThreshold: number;
};

export type HealthAction = {
  type: "topup" | "repay" | "liquidate" | "none";
  amount?: bigint;
  reason: string;
  estimatedCostUsd: number;
};

export const SAFE_HEALTH_FACTOR = 1.5;
export const ALERT_HEALTH_FACTOR = 1.1;
export const LIQUIDATION_HEALTH_FACTOR = 1.0;

export function assessHealth(pos: LendingPosition): HealthAction {
  if (pos.healthFactor >= SAFE_HEALTH_FACTOR) {
    return { type: "none", reason: "position healthy", estimatedCostUsd: 0 };
  }
  if (pos.healthFactor >= ALERT_HEALTH_FACTOR) {
    const shortfall = SAFE_HEALTH_FACTOR - pos.healthFactor;
    const borrowUsd = Number(pos.borrow.amount) * pos.borrow.priceUsd;
    const topupUsd = shortfall * borrowUsd * 0.2;
    return {
      type: "topup",
      amount: BigInt(Math.ceil(topupUsd * 1e18)),
      reason: `HF=${pos.healthFactor.toFixed(3)} below safe=${SAFE_HEALTH_FACTOR}`,
      estimatedCostUsd: topupUsd,
    };
  }
  if (pos.healthFactor >= LIQUIDATION_HEALTH_FACTOR) {
    return {
      type: "repay",
      reason: `HF=${pos.healthFactor.toFixed(3)} near liquidation — repay required`,
      estimatedCostUsd: 50, // gas estimate
    };
  }
  return {
    type: "liquidate",
    reason: `HF=${pos.healthFactor.toFixed(3)} < 1 — position liquidatable`,
    estimatedCostUsd: 0,
  };
}

export function healthColor(hf: number): "green" | "yellow" | "red" {
  if (hf >= SAFE_HEALTH_FACTOR) return "green";
  if (hf >= ALERT_HEALTH_FACTOR) return "yellow";
  return "red";
}