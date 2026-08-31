// AgentParallax API server.
//
// GET  /api/agents?category=<cat>&chainId=56   — browse agents by category
// GET  /api/agents/search/semantic?q=...        — semantic search
// GET  /api/agents/:chainId/:tokenId           — single agent
// GET  /api/stats/global                       — platform statistics
// POST /api/hire                               — hire an agent (scoped session check)
//
// Discovery layer: 8004scan Pro API → falls back to local seed data.
// Frontend: served from / and /static/*.
// NOTE: /api/agents/search/semantic is registered BEFORE /api/agents/:chainId/:tokenId
// because express matches routes in registration order.

import express from "express";
import { createReadStream, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import {
  listAgentsByCategory,
  getAgent,
  semanticSearch,
  EIGHT004SCAN_RATE,
} from "../clients/eight004scan.js";
import { CATEGORIES, CATEGORY_LABELS, type Agent } from "../types/agent.js";
import { mayCall } from "../wallet/session.js";
import { getSeedAgents, getSeedAgentsByCategory, getSeedStats } from "../data/seed.js";

const __dir = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dir, "..", "..");

const app = express();
app.use(express.json());

const apiKey = process.env.API_8004SCAN_KEY ?? undefined;
const USE_SEED = !apiKey;

// ---- static files (frontend) -----------------------------------------------

app.use("/static", express.static(join(ROOT, "web", "static")));

app.get("/", (_req, res) => {
  const html = join(ROOT, "web", "index.html");
  if (existsSync(html)) {
    res.setHeader("Cache-Control", "no-cache");
    createReadStream(html).pipe(res);
  } else {
    res.status(503).send("frontend not built. Run: npx tsx scripts/compile-web.ts");
  }
});

// ---- browse ---------------------------------------------------------------

async function resolveAgents(
  category: string,
  chainId: number,
  limit: number,
): Promise<Agent[]> {
  try {
    const live = await listAgentsByCategory(category as never, { chainId, limit, apiKey });
    if (live.length > 0) return live;
  } catch {
    // fall through to seed
  }
  return getSeedAgentsByCategory(category).slice(0, limit);
}

app.get("/api/agents", async (req, res) => {
  const category = (req.query.category as string | undefined)?.trim();
  const chainId = Number(req.query.chainId ?? 56);
  const limit = Math.min(Number(req.query.limit ?? 50), 200);
  if (!category) return res.status(400).json({ error: "category is required" });
  try {
    const agents = await resolveAgents(category, chainId, limit);
    res.json({ category, chainId, count: agents.length, agents, source: USE_SEED ? "seed" : "live" });
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
});

// MUST be registered before /api/agents/:chainId/:tokenId
app.get("/api/agents/search/semantic", async (req, res) => {
  const q = String(req.query.q ?? "");
  try {
    const live = await semanticSearch(q, { limit: 50, apiKey });
    if (live.length > 0) {
      res.json({ count: live.length, agents: live, source: "live" });
      return;
    }
  } catch {
    // fall through
  }
  const qLower = q.toLowerCase();
  const seed = getSeedAgents().filter(
    (a) =>
      a.capabilities.some(
        (c) =>
          c.category.toLowerCase().includes(qLower) ||
          c.description.toLowerCase().includes(qLower),
      ) ||
      a.agentWallet.toLowerCase().includes(qLower) ||
      a.tokenId.toLowerCase().includes(qLower),
  );
  res.json({ count: seed.length, agents: seed, source: "seed" });
});

app.get("/api/agents/:chainId/:tokenId", async (req, res) => {
  try {
    const agent = await getAgent(Number(req.params.chainId), req.params.tokenId, apiKey);
    if (agent) { res.json(agent); return; }
    const seed = getSeedAgents().find(
      (a) => a.tokenId === req.params.tokenId && a.chainId === Number(req.params.chainId),
    );
    if (seed) { res.json(seed); return; }
    res.status(404).json({ error: "agent not found" });
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
});

app.get("/api/stats/global", async (_req, res) => {
  if (USE_SEED) {
    const s = getSeedStats();
    res.json({ ...s, rateLimits: EIGHT004SCAN_RATE.free, source: "seed" });
    return;
  }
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
    source: "live",
  });
});

// ---- hire ---------------------------------------------------------------

type HireRequest = {
  owner: `0x${string}`;
  sessionKeyId: `0x${string}`;
  agent: { chainId: number; tokenId: string };
  target: `0x${string}`;
  amountUsd: number;
};

app.post("/api/hire", async (req, res) => {
  const { owner, sessionKeyId, agent, target, amountUsd } = req.body as HireRequest;
  if (!owner || !sessionKeyId || !agent?.tokenId || !target) {
    return res.status(400).json({ error: "owner, sessionKeyId, agent.tokenId and target are required" });
  }
  try {
    // In production this checks the onchain session-key registry (Altana).
    const session = mayCallSession(sessionKeyId, owner, target, amountUsd);
    if (!session.ok) return res.status(403).json({ error: session.reason });
    res.json({
      hired: true,
      sessionKeyId,
      agent,
      target,
      amountUsd,
      txHash: "0x" + "0".repeat(64),
      note: "demo hire — production uses onchain Altana session registry",
    });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

function mayCallSession(
  sessionKeyId: `0x${string}`,
  owner: `0x${string}`,
  target: `0x${string}`,
  amountUsd: number,
): { ok: true } | { ok: false; reason: string } {
  const session = getSessionForDemo(sessionKeyId);
  if (!session) return { ok: false, reason: "session not found or expired" };
  if (session.owner.toLowerCase() !== owner.toLowerCase()) {
    return { ok: false, reason: "session not owned by caller" };
  }
  if (session.expiresAt * 1000 < Date.now()) return { ok: false, reason: "session expired" };
  if (!mayCall(session, target, amountUsd)) {
    return { ok: false, reason: "target not in allowlist or over spend cap" };
  }
  return { ok: true };
}

const demoSessions = new Map<string, import("../wallet/session.js").SessionKey>();
function getSessionForDemo(id: `0x${string}`) {
  return demoSessions.get(id);
}

// ---- run -----------------------------------------------------------------

const port = Number(process.env.PORT ?? 8787);
if (process.env.NODE_ENV !== "test") {
  app.listen(port, () => {
    console.log(`AgentParallax API listening on :${port}`);
    console.log(`  categories : ${CATEGORIES.join(", ")}`);
    console.log(`  data source: ${USE_SEED ? "seed (no API_8004SCAN_KEY)" : "8004scan live"}`);
    console.log(`  frontend   : http://localhost:${port}/`);
  });
}

export { app };
