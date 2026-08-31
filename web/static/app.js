// web/app.ts
var $ = (s, r = document) => r.querySelector(s);
var $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
var CATEGORIES = [
  { id: "rebalancing", label: "Rebalancing", color: "#7c5cff" },
  { id: "grid_trading", label: "Grid Trading", color: "#22c1c3" },
  { id: "yield_optimization", label: "Yield Optimisation", color: "#ffb547" },
  { id: "health_factor", label: "Health Factor", color: "#ff5c8a" }
];
var state = {
  category: "rebalancing",
  q: "",
  agents: [],
  loading: false,
  selected: null,
  hiring: false,
  hireResult: null
};
var API = "/api";
async function fetchJSON(path) {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return await res.json();
}
async function loadAgents() {
  state.loading = true;
  render();
  try {
    const qs = state.q ? `&q=${encodeURIComponent(state.q)}` : "";
    if (state.q) {
      const r = await fetchJSON(
        `/agents/search/semantic?limit=50&q=${encodeURIComponent(state.q)}`
      );
      state.agents = r.agents;
    } else {
      const r = await fetchJSON(
        `/agents?category=${state.category}&limit=50`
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
    const s = await fetchJSON(
      "/stats/global"
    );
    const el = $("#stats");
    if (el) {
      el.innerHTML = `
        <div class="stat"><span class="num">${s.totalAgents.toLocaleString()}</span><span class="lbl">total agents</span></div>
        ${s.perCategory.map((c) => `<div class="stat"><span class="num">${c.count}</span><span class="lbl">${c.label}</span></div>`).join("")}
      `;
    }
  } catch (e) {
    console.error("stats:", e);
  }
}
function render() {
  $$(".cat-pill").forEach((p) => {
    const id = p.getAttribute("data-cat");
    p.classList.toggle("active", state.category === id);
  });
  const grid = $("#grid");
  if (state.loading) {
    grid.innerHTML = `<div class="loading">Loading ${CATEGORIES.find((c) => c.id === state.category)?.label}\u2026</div>`;
    return;
  }
  if (!state.agents.length) {
    grid.innerHTML = `<div class="empty">No agents found. Try another category.</div>`;
    return;
  }
  grid.innerHTML = state.agents.slice(0, 24).map(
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
        ${a.capabilities.map(
      (c) => `<span class="cap" data-cat="${c.category}">${labelFor(c.category)}</span>`
    ).join("")}
      </div>
      <div class="row">
        <span class="metric"><b>${a.reputation.jobsCompleted}</b> jobs</span>
        <span class="metric"><b>${(a.reputation.successRate * 100).toFixed(0)}%</b> success</span>
        <span class="metric"><b>$${a.session.spendCapUsd}</b> cap</span>
      </div>
      <button class="hire-btn" data-token="${a.tokenId}" data-chain="${a.chainId}">Hire</button>
    </div>
  `
  ).join("");
  $$(".hire-btn").forEach(
    (b) => b.addEventListener("click", (e) => {
      e.stopPropagation();
      const t = b.dataset.token;
      const c = Number(b.dataset.chain);
      const agent = state.agents.find((a) => a.tokenId === t && a.chainId === c);
      if (agent) openDetail(agent);
    })
  );
  $$(".card").forEach(
    (card) => card.addEventListener("click", () => {
      const t = card.dataset.token;
      const c = Number(card.dataset.chain);
      const agent = state.agents.find((a) => a.tokenId === t && a.chainId === c);
      if (agent) openDetail(agent);
    })
  );
}
function openDetail(a) {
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
          <div class="muted">agent #${a.tokenId} \xB7 chain ${a.chainId}</div>
        </div>
        <button class="x" id="modal-x">\xD7</button>
      </div>
      <div class="grid2">
        <div class="block">
          <h3>Capabilities</h3>
          ${a.capabilities.map(
    (c) => `
            <div class="cap-row">
              <span class="cap" data-cat="${c.category}">${labelFor(c.category)}</span>
              <div class="cap-desc">${c.description || "\u2014"}</div>
              <div class="muted">$${c.pricingUsd}/activation \xB7 ${(c.avgCycleMs / 1e3).toFixed(0)}s cycle</div>
            </div>`
  ).join("")}
        </div>
        <div class="block">
          <h3>Reputation</h3>
          <div class="kpi"><span class="num">${a.reputation.score}</span><span class="lbl">/1000</span></div>
          <div class="muted">${a.reputation.jobsCompleted} jobs \xB7 ${(a.reputation.successRate * 100).toFixed(1)}% success \xB7 ${a.reputation.avgLatencyMs}ms latency</div>
        </div>
        <div class="block">
          <h3>Session (Altana-style)</h3>
          <div class="muted">spend cap: <b>$${a.session.spendCapUsd}</b></div>
          <div class="muted">allowlist: ${a.session.allowlist.length} contracts</div>
          <div class="muted">expires: ${a.session.expiresAt ? new Date(a.session.expiresAt * 1e3).toLocaleString() : "\u2014"}</div>
        </div>
        <div class="block">
          <h3>Hire</h3>
          <div class="muted">$0.50 demo hire \u2014 checks session, signed via 8004scan</div>
          <button class="primary" id="do-hire" ${state.hiring ? "disabled" : ""}>${state.hiring ? "Hiring\u2026" : "Hire for $0.50"}</button>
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
async function doHire(a) {
  state.hiring = true;
  render();
  const out = $("#hire-out");
  if (out) out.innerHTML = `<div class="muted">submitting\u2026</div>`;
  try {
    const res = await fetch(`${API}/hire`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        owner: a.owner,
        sessionKeyId: a.session.allowlist[0] || "0x0",
        agent: { chainId: a.chainId, tokenId: a.tokenId },
        target: a.session.allowlist[0] || "0x0",
        amountUsd: 0.5
      })
    });
    const data = await res.json();
    state.hireResult = { ok: res.ok, message: res.ok ? "hired \u2713" : data.error || "failed" };
    if (out) {
      out.innerHTML = `<div class="${res.ok ? "ok" : "err"}">${res.ok ? "Hired" : "Failed: " + (data.error || "unknown")}</div>`;
    }
  } catch (e) {
    state.hireResult = { ok: false, message: e.message };
    if (out) out.innerHTML = `<div class="err">error: ${e.message}</div>`;
  }
  state.hiring = false;
  render();
}
function colorFor(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = h * 31 + id.charCodeAt(i) >>> 0;
  return `hsl(${h % 360}, 60%, 50%)`;
}
function initials(id) {
  return id.slice(2, 4).toUpperCase();
}
function shortAddr(a) {
  return a.length > 12 ? `${a.slice(0, 6)}\u2026${a.slice(-4)}` : a;
}
function labelFor(cat) {
  return CATEGORIES.find((c) => c.id === cat)?.label ?? cat;
}
window.addEventListener("DOMContentLoaded", () => {
  const search = $("#search");
  search.addEventListener("input", () => {
    state.q = search.value;
    if (state.q.length === 0 || state.q.length > 2) {
      loadAgents();
    }
  });
  const rail = $("#cat-rail");
  rail.innerHTML = CATEGORIES.map(
    (c) => `<button class="cat-pill" data-cat="${c.id}" style="--c:${c.color}">${c.label}</button>`
  ).join("");
  $$(".cat-pill").forEach((p) => {
    p.addEventListener("click", () => {
      state.category = p.dataset.cat;
      state.q = "";
      search.value = "";
      loadAgents();
    });
  });
  $("#modal").addEventListener("click", (e) => {
    if (e.target === $("#modal")) closeDetail();
  });
  loadAgents();
  loadStats();
});
