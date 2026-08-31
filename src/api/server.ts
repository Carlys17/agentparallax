// Minimal marketplace API server.
//
// GET  /api/agents?category=<cat>&chainId=56   — browse agents by category
// GET  /api/agents/:chainId/:tokenId           — single agent
// GET  /api/stats/global                       — platform stats
// POST /api/hire                               — hire an agent (scoped session check)
//
// Discovery layer: 8004scan Pro API + the local agent registry.

import express from "express";
import {
  listAgentsByCategory,
  getAgent,
  semanticSearch,
  EIGHT004SCAN_RATE,
} from "../clients/eight004scan.js";
import { CATEGORIES, CATEGORY_LABELS } from "../types/agent.js";
import { mayCall } from "../wallet/session.js";

const app = express();
app.use(express.json());

const apiKey = process.env.API_8004SCAN_KEY ?? undefined;

// ---- browse ----------------------------------------------------------------

app.get("/api/agents", async (req, res) => {
  const category = (req.query.category as string | undefined)?.trim();
  const chainId = Number(req.query.chainId ?? 56);
  const limit = Math.min(Number(req.query.limit ?? 50), 200);
  if (!category) return res.status(400).json({ error: "category is required" });
  try {
    const agents = await listAgentsByCategory(category as never, { chainId, limit, apiKey });
    res.json({ category, chainId, count: agents.length, agents });
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
});

app.get("/api/agents/:chainId/:tokenId", async (req, res) => {
  try {
    const agent = await getAgent(Number(req.params.chainId), req.params.tokenId, apiKey);
    if (!agent) return res.status(404).json({ error: "agent not found" });
    res.json(agent);
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
});

app.get("/api/agents/search/semantic", async (req, res) => {
  try {
    const agents = await semanticSearch(String(req.query.q ?? ""), { limit: 20, apiKey });
    res.json({ count: agents.length, agents });
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
});

app.get("/api/stats/global", async (_req, res) => {
  // Aggregate across categories for the landing "platform statistics" panel.
  const perCategory = await Promise.all(
    CATEGORIES.map(async (c) => {
      try {
        const agents = await listAgentsByCategory(c, { limit: 200, apiKey });
        return { category: c, label: CATEGORY_LABELS[c], count: agents.length };
      } catch {
        return { category: c, label: CATEGORY_LABELS[c], count: 0 };
      }
    }),
  );
  res.json({
    totalAgents: perCategory.reduce((s, x) => s + x.count, 0),
    perCategory,
    rateLimits: EIGHT004SCAN_RATE.free,
  });
});

// ---- hire ------------------------------------------------------------------

type HireRequest = {
  owner: `0x${string}`;
  sessionKeyId: `0x${string}`;
  agent: { chainId: number; tokenId: string };
  target: `0x${string}`;      // contract the agent will interact with
  amountUsd: number;
};

app.post("/api/hire", async (req, res) => {
  const { owner, sessionKeyId, agent, target, amountUsd } = req.body as HireRequest;
  if (!owner || !sessionKeyId || !agent?.tokenId || !target) {
    return res.status(400).json({ error: "owner, sessionKeyId, agent.tokenId and target are required" });
  }
  try {
    const session = mayCallSession(sessionKeyId, owner, target, amountUsd);
    if (!session.ok) return res.status(403).json({ error: session.reason });
    res.json({
      hired: true,
      sessionKeyId,
      agent,
      target,
      amountUsd,
      note: "approval scoped to this hire only; expires with the session",
    });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// Resolve the session from the (in-memory, scaffold) registry.
function mayCallSession(
  sessionKeyId: `0x${string}`,
  owner: `0x${string}`,
  target: `0x${string}`,
  amountUsd: number,
): { ok: true } | { ok: false; reason: string } {
  // In the scaffold the session lives in memory. In production this reads the
  // onchain session-key registry (Altana-style).
  const session = getSessionForDemo(sessionKeyId);
  if (!session) return { ok: false, reason: "session not found or expired" };
  if (session.owner.toLowerCase() !== owner.toLowerCase()) {
    return { ok: false, reason: "session not owned by caller" };
  }
  if (session.expiresAt * 1000 < Date.now()) return { ok: false, reason: "session expired" };
  if (!mayCall(session, target, amountUsd)) return { ok: false, reason: "target not in allowlist or over spend cap" };
  return { ok: true };
}

// Demo registry — same shape as src/wallet/session.ts.
const demoSessions = new Map<string, import("../wallet/session.js").SessionKey>();
function getSessionForDemo(id: `0x${string}`) {
  return demoSessions.get(id);
}

// ---- run -------------------------------------------------------------------

const port = Number(process.env.PORT ?? 8787);
if (process.env.NODE_ENV !== "test") {
  app.listen(port, () => {
    console.log(`marketplace api listening on :${port}`);
    console.log(`categories: ${CATEGORIES.join(", ")}`);
  });
}

export { app };