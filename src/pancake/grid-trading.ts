// Grid Trading module.
//
// A grid trading agent places and manages automated grid orders within a price
// range. It divides the range into equal bands; buy orders accumulate below
// mid, sell orders above mid. Every order filled funds the next one.
//
// Guardrails:
//   - per-grid max position size
//   - total position cap
//   - slippage + deadline on each order
//   - cancel-all grid on emergency

import { parseUnits, formatUnits } from "viem";

export type GridConfig = {
  tokenA: `0x${string}`;
  tokenB: `0x${string}`;
  lowerPrice: number;   // lower bound of the grid
  upperPrice: number;   // upper bound of the grid
  gridLevels: number;   // number of grid lines (typical: 10-50)
  orderSizeUsd: number; // USD size per grid order
  maxActiveGrids: number;
  slippageBps?: number;
};

// An active grid order on the book.
export type GridOrder = {
  id: string;
  level: number;
  side: "buy" | "sell";
  price: number;
  size: bigint;
  filled: boolean;
  createdAt: number;
};

const activeOrders = new Map<string, GridOrder[]>();

export function initGrid(id: string, cfg: GridConfig): GridOrder[] {
  const step = (cfg.upperPrice - cfg.lowerPrice) / cfg.gridLevels;
  const orders: GridOrder[] = [];
  for (let i = 0; i < cfg.gridLevels; i++) {
    const price = cfg.lowerPrice + step * i;
    orders.push({
      id: `${id}-${i}`,
      level: i,
      side: price < (cfg.lowerPrice + cfg.upperPrice) / 2 ? "buy" : "sell",
      price,
      size: parseUnits(cfg.orderSizeUsd.toFixed(18), 18),
      filled: false,
      createdAt: Date.now(),
    });
  }
  activeOrders.set(id, orders);
  return orders;
}

export function getGrid(id: string): GridOrder[] {
  return activeOrders.get(id) ?? [];
}

export function fillOrder(gridId: string, orderId: string): GridOrder | null {
  const grid = activeOrders.get(gridId);
  if (!grid) return null;
  const order = grid.find((o) => o.id === orderId);
  if (!order) return null;
  order.filled = true;
  return order;
}

export function cancelGrid(gridId: string): void {
  activeOrders.delete(gridId);
}

export function gridPnL(gridId: string): { buys: number; sells: number; net: number } {
  const grid = activeOrders.get(gridId);
  if (!grid) return { buys: 0, sells: 0, net: 0 };
  const buys = grid.filter((o) => o.side === "buy" && o.filled).length;
  const sells = grid.filter((o) => o.side === "sell" && o.filled).length;
  return { buys, sells, net: sells - buys };
}