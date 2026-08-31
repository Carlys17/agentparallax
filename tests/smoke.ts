// Smoke test: server boots, seed serves, hire flow works.
// Usage: npx tsx tests/smoke.ts
// The test spins up the express app on an ephemeral port and hits the endpoints.

import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const PORT = 8899;

async function main() {
  console.log("starting server on :" + PORT);
  const proc = spawn("npx", ["tsx", "src/api/server.ts"], {
    env: { ...process.env, PORT: String(PORT), API_8004SCAN_KEY: "" },
    stdio: ["ignore", "pipe", "pipe"],
    detached: true,
  });
  let log = "";
  proc.stdout!.on("data", (d) => { log += d; });
  proc.stderr!.on("data", (d) => { log += d; });

  // wait for readiness
  let up = false;
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    try {
      await fetch(`http://127.0.0.1:${PORT}/api/stats/global`);
      up = true;
      break;
    } catch { /* not yet */ }
  }
  if (!up) {
    console.error("server did not come up. log:\n" + log);
    process.exit(1);
  }

  let failures = 0;
  const check = (name: string, ok: boolean, extra = "") => {
    console.log(`${ok ? "✓" : "✗"} ${name}${extra ? " — " + extra : ""}`);
    if (!ok) failures++;
  };

  // 1. frontend
  const html = await (await fetch(`http://127.0.0.1:${PORT}/`)).text();
  check("frontend serves", html.includes("AgentParallax") && html.includes("/static/app.js"));

  // 2. static js
  const js = await (await fetch(`http://127.0.0.1:${PORT}/static/app.js`)).text();
  check("app.js serves", js.length > 1000);

  // 3. stats
  const stats = await (await fetch(`http://127.0.0.1:${PORT}/api/stats/global`)).json();
  check("stats: totalAgents=20", stats.totalAgents === 20, `got ${stats.totalAgents}`);
  check("stats: 4 categories", stats.perCategory.length === 4);
  check("stats: 5 per category", stats.perCategory.every((c: { count: number }) => c.count === 5));

  // 4. agents by category
  const rebal = await (await fetch(`http://127.0.0.1:${PORT}/api/agents?category=rebalancing`)).json();
  check("agents(rebalancing): 5", rebal.count === 5, `got ${rebal.count}`);
  check("agents(rebalancing): seed source", rebal.source === "seed");

  const grid = await (await fetch(`http://127.0.0.1:${PORT}/api/agents?category=grid_trading`)).json();
  check("agents(grid_trading): 5", grid.count === 5, `got ${grid.count}`);

  const yieldr = await (await fetch(`http://127.0.0.1:${PORT}/api/agents?category=yield_optimization`)).json();
  check("agents(yield_optimization): 5", yieldr.count === 5, `got ${yieldr.count}`);

  const health = await (await fetch(`http://127.0.0.1:${PORT}/api/agents?category=health_factor`)).json();
  check("agents(health_factor): 5", health.count === 5, `got ${health.count}`);

  // 5. single agent
  const one = await (await fetch(`http://127.0.0.1:${PORT}/api/agents/56/80040001`)).json();
  check("agent detail: tokenId", one.tokenId === "80040001");
  check("agent detail: capability", one.capabilities?.[0]?.category === "rebalancing");

  // 6. semantic search
  const search = await (await fetch(`http://127.0.0.1:${PORT}/api/agents/search/semantic?q=rebalancing`)).json();
  check("semantic: finds rebalancing", (search.count ?? 0) >= 1, `got ${search.count}`);

  // 7. hire: missing fields → 400
  const bad = await fetch(`http://127.0.0.1:${PORT}/api/hire`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({}),
  });
  check("hire: 400 on missing fields", bad.status === 400);

  // 8. hire: unknown session → 403
  const forbidden = await fetch(`http://127.0.0.1:${PORT}/api/hire`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      owner: "0x0000000000000000000000000000000000000001",
      sessionKeyId: "0xdeadbeef",
      agent: { chainId: 56, tokenId: "80040001" },
      target: "0x0BFbCF9fa4f9C56B0F40a671Ad40E0805A091865",
      amountUsd: 0.5,
    }),
  });
  check("hire: 403 on unknown session", forbidden.status === 403);

  console.log(failures === 0 ? "\nALL TESTS PASSED" : `\n${failures} FAILURES`);
  proc.kill("SIGTERM");
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error("smoke crashed:", e);
  process.exit(1);
});