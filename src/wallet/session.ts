// Agent wallet & scoped session keys (Altana-style, per BNB Agent Studio v2).
//
// An agent holds its own wallet (Trust Wallet AgentKit / TWAK). The owner
// grants a scoped session: which contracts the agent may call, how much it
// may spend, and when the permission expires. Grant and revoke stay with the
// owner; revocation is one transaction and takes effect immediately.
//
// Every session key is registered in a public onchain registry, so any app
// or agent can check which keys hold authority on a wallet and when that
// authority expires.

import { parseUnits, formatUnits } from "viem";

export type SessionKey = {
  id: `0x${string}`;              // keystore id (hashed onchain)
  wallet: `0x${string}`;          // agent's own wallet
  owner: `0x${string}`;           // granting owner
  allowlist: `0x${string}`[];     // contracts the agent may call
  spendCapUsd: number;            // per-session spend cap
  expiresAt: number;              // unix seconds
};

export type SessionGrant = Omit<SessionKey, "id">;

// In production these write to the onchain registry. For the hackathon
// scaffold we keep an in-memory registry with the same shape.
const registry = new Map<string, SessionKey>();

export function grantSession(grant: SessionGrant): SessionKey {
  const id = keystoreId(grant.wallet, grant.owner, grant.expiresAt);
  const key: SessionKey = { id, ...grant };
  registry.set(id, key);
  return key;
}

export function revokeSession(id: `0x${string}`): boolean {
  // Revocation is one transaction and takes effect immediately.
  return registry.delete(id);
}

export function getSession(id: `0x${string}`): SessionKey | undefined {
  return registry.get(id);
}

export function isSessionValid(key: SessionKey, now = Date.now() / 1000): boolean {
  return key.expiresAt > now && key.spendCapUsd > 0;
}

// Check whether the agent may call `target` within its session limits.
export function mayCall(key: SessionKey, target: `0x${string}`, amountUsd = 0): boolean {
  if (!isSessionValid(key)) return false;
  if (!key.allowlist.some((a) => a.toLowerCase() === target.toLowerCase())) return false;
  if (amountUsd > key.spendCapUsd) return false;
  return true;
}

function keystoreId(wallet: `0x${string}`, owner: `0x${string}`, expiresAt: number): `0x${string}` {
  // Deterministic keystore id. Production version hashes via keccak256.
  const raw = `${wallet}${owner}${expiresAt}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `0x${h.toString(16).padStart(8, "0").repeat(8)}` as `0x${string}`;
}

export { parseUnits, formatUnits };