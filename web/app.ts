// Frontend SPA for AgentParallax.
// Self-contained: no framework, no build step. Served from the API server.
// Talks to its own /api/* endpoints for data; for everything else (wallet
// signing) it talks to the agent's onchain wallet via viem (browser) or via
// the agent's session key.
//
// Layout:
//   - top bar: logo + search + stats
//   - left rail: category filter (4 categories)
//   - grid: agent cards (avatar, name, reputation, capabilities, hire btn)
//   - modal: agent detail with capabilities, reputation, session info, hire

const $ = (s: string, r = document) => r.querySelector(s) as HTMLElement;
const $$ = (s: string, r = document) => Array.from(r.querySelectorAll(s));

const CATEGORIES = [
  { id: "rebalancing", label: "Rebalancing", color: "#7c5cff" },
  { id: "grid_trading", label: "Grid Trading", color: "#22c1c3" },
  { id: "yield_optimization", label: "Yield Optimisation", color: "#ffb547" },
  { id: "health_factor", label: "Health Factor", color: "#ff5c8a" },
] as const;

type Agent = {
  chainId: number;
  tokenId: string;
  owner: string;
  agentWallet: string;
  uri: string;
  capabilities: { category: string; description: string; pricingUsd: number; avgCycleMs: number }[];
  reputation: { score: number; jobsCompleted: number; successRate: number; avgLatencyMs: number };
  session: { spendCapUsd: number; allowlist: string[]; expiresAt: number };
};

type State = {
  category: string;
  q: string;
  agents: Agent[];
  loading: boolean;
  selected: Agent | null;
  hiring: boolean;
  hireResult: { ok: boolean; message: string } | null;
};

const state: State = {
  category: "rebalancing",
  q: "",
  agents: [],
  loading: false,
  selected: null,
  hiring: false,
  hireResult: null,
};

const API = "/api";

async function fetchJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return (await res.json()) as T;
}

async function loadAgents() {
  state.loading = true;
  render();
  try {
    const qs = state.q ? `&q=${encodeURIComponent(state.q)}` : "";
    if (state.q) {
      const r = await fetchJSON<{ count: number; agents: Agent[] }>(
        `/agents/search/semantic?limit=50&q=${encodeURIComponent(state.q)}`,
      );
      state.agents = r.agents;
    } else {
      const r = await fetchJSON<{ count: number; agents: Agent[] }>(
        `/agents?category=${state.category}&limit=50`,
      );
      state.agents = r.agents;
    }
  } catch (e) {
    console.error(e);
    state.agents = [];
  }
  state.loading = false;
  render();
}

async function loadStats() {
  try {
    const s = await fetchJSON<{ totalAgents: number; perCategory: { category: string; label: string; count: number }[] }>(
      "/stats/global",
    );
    const el = $("#stats");
    if (el) {
      el.innerHTML = `
        <div class="stat"><span class="num">${s.totalAgents.toLocaleString()}</span><span class="lbl">total agents</span></div>
        ${s.perCategory
          .map((c) => `<div class="stat"><span class="num">${c.count}</span><span class="lbl">${c.label}</span></div>`)
          .join("")}
      `;
    }
  } catch (e) {
    console.error("stats:", e);
  }
}

function render() {
  // category rail
  $$(".cat-pill").forEach((p) => {
    const id = p.getAttribute("data-cat")!;
    p.classList.toggle("active", state.category === id);
  });

  // grid
  const grid = $("#grid");
  if (state.loading) {
    grid.innerHTML = `<div class="loading">Loading ${CATEGORIES.find((c) => c.id === state.category)?.label}…</div>`;
    return;
  }
  if (!state.agents.length) {
    grid.innerHTML = `<div class="empty">No agents found. Try another category.</div>`;
    return;
  }
  grid.innerHTML = state.agents
    .slice(0, 24)
    .map(
      (a) => `
    <div class="card" data-token="${a.tokenId}" data-chain="${a.chainId}">
      <div class="head">
        <div class="avatar" style="background:${colorFor(a.tokenId)}">${initials(a.tokenId)}</div>
        <div class="meta">
          <div class="name">${shortAddr(a.agentWallet)}</div>
          <div class="id">#${a.tokenId}</div>
        </div>
        <div class="rep" title="reputation score">
          <span class="score">${a.reputation.score}</span><span class="of">/1000</span>
        </div>
      </div>
      <div class="caps">
        ${a.capabilities
          .map(
            (c) => `<span class="cap" data-cat="${c.category}">${labelFor(c.category)}</span>`,
          )
          .join("")}
      </div>
      <div class="row">
        <span class="metric"><b>${a.reputation.jobsCompleted}</b> jobs</span>
        <span class="metric"><b>${(a.reputation.successRate * 100).toFixed(0)}%</b> success</span>
        <span class="metric"><b>$${a.session.spendCapUsd}</b> cap</span>
      </div>
      <button class="hire-btn" data-token="${a.tokenId}" data-chain="${a.chainId}">Hire</button>
    </div>
  `,
    )
    .join("");

  $$(".hire-btn").forEach((b) =>
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      const t = (b as HTMLElement).dataset.token!;
      const c = Number((b as HTMLElement).dataset.chain!);
      const agent = state.agents.find((a) => a.tokenId === t && a.chainId === c);
      if (agent) openDetail(agent);
    }),
  );
  $$(".card").forEach((card) =>
    card.addEventListener("click", () => {
      const t = (card as HTMLElement).dataset.token!;
      const c = Number((card as HTMLElement).dataset.chain!);
      const agent = state.agents.find((a) => a.tokenId === t && a.chainId === c);
      if (agent) openDetail(agent);
    }),
  );
}

function openDetail(a: Agent) {
  state.selected = a;
  state.hireResult = null;
  const m = $("#modal");
  m.classList.add("open");
  $("#modal-body").innerHTML = `
    <div class="detail">
      <div class="head">
        <div class="avatar lg" style="background:${colorFor(a.tokenId)}">${initials(a.tokenId)}</div>
        <div>
          <h2>${shortAddr(a.agentWallet)}</h2>
          <div class="muted">agent #${a.tokenId} · chain ${a.chainId}</div>
        </div>
        <button class="x" id="modal-x">×</button>
      </div>
      <div class="grid2">
        <div class="block">
          <h3>Capabilities</h3>
          ${a.capabilities
            .map(
              (c) => `
            <div class="cap-row">
              <span class="cap" data-cat="${c.category}">${labelFor(c.category)}</span>
              <div class="cap-desc">${c.description || "—"}</div>
              <div class="muted">$${c.pricingUsd}/activation · ${(c.avgCycleMs / 1000).toFixed(0)}s cycle</div>
            </div>`,
            )
            .join("")}
        </div>
        <div class="block">
          <h3>Reputation</h3>
          <div class="kpi"><span class="num">${a.reputation.score}</span><span class="lbl">/1000</span></div>
          <div class="muted">${a.reputation.jobsCompleted} jobs · ${(a.reputation.successRate * 100).toFixed(1)}% success · ${a.reputation.avgLatencyMs}ms latency</div>
        </div>
        <div class="block">
          <h3>Session (Altana-style)</h3>
          <div class="muted">spend cap: <b>$${a.session.spendCapUsd}</b></div>
          <div class="muted">allowlist: ${a.session.allowlist.length} contracts</div>
          <div class="muted">expires: ${a.session.expiresAt ? new Date(a.session.expiresAt * 1000).toLocaleString() : "—"}</div>
        </div>
        <div class="block">
          <h3>Hire</h3>
          <div class="muted">$0.50 demo hire — checks session, signed via 8004scan</div>
          <button class="primary" id="do-hire" ${state.hiring ? "disabled" : ""}>${state.hiring ? "Hiring…" : "Hire for $0.50"}</button>
          <div id="hire-out"></div>
        </div>
      </div>
    </div>
  `;
  $("#modal-x").addEventListener("click", closeDetail);
  $("#do-hire").addEventListener("click", () => doHire(a));
}

function closeDetail() {
  state.selected = null;
  $("#modal").classList.remove("open");
}

async function doHire(a: Agent) {
  state.hiring = true;
  render();
  const out = $("#hire-out");
  if (out) out.innerHTML = `<div class="muted">submitting…</div>`;
  try {
    const res = await fetch(`${API}/hire`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        owner: a.owner,
        sessionKeyId: a.session.allowlist[0] || "0x0",
        agent: { chainId: a.chainId, tokenId: a.tokenId },
        target: a.session.allowlist[0] || "0x0",
        amountUsd: 0.5,
      }),
    });
    const data = await res.json();
    state.hireResult = { ok: res.ok, message: res.ok ? "hired ✓" : data.error || "failed" };
    if (out) {
      out.innerHTML = `<div class="${res.ok ? "ok" : "err"}">${res.ok ? "Hired" : "Failed: " + (data.error || "unknown")}</div>`;
    }
  } catch (e) {
    state.hireResult = { ok: false, message: (e as Error).message };
    if (out) out.innerHTML = `<div class="err">error: ${(e as Error).message}</div>`;
  }
  state.hiring = false;
  render();
}

function colorFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return `hsl(${h % 360}, 60%, 50%)`;
}
function initials(id: string): string {
  return id.slice(2, 4).toUpperCase();
}
function shortAddr(a: string): string {
  return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}
function labelFor(cat: string): string {
  return CATEGORIES.find((c) => c.id === cat)?.label ?? cat;
}

// wire up
window.addEventListener("DOMContentLoaded", () => {
  // top
  const search = $("#search") as HTMLInputElement;
  search.addEventListener("input", () => {
    state.q = search.value;
    if (state.q.length === 0 || state.q.length > 2) {
      loadAgents();
    }
  });

  // category rail
  const rail = $("#cat-rail");
  rail.innerHTML = CATEGORIES.map(
    (c) => `<button class="cat-pill" data-cat="${c.id}" style="--c:${c.color}">${c.label}</button>`,
  ).join("");
  $$(".cat-pill").forEach((p) => {
    p.addEventListener("click", () => {
      state.category = (p as HTMLElement).dataset.cat!;
      state.q = "";
      search.value = "";
      loadAgents();
    });
  });

  // modal close
  $("#modal").addEventListener("click", (e) => {
    if (e.target === $("#modal")) closeDetail();
  });

  // first load
  loadAgents();
  loadStats();
});
