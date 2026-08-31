# Agent Advantage Report

> **Required for the TermiX track ($10,000 USDT).**
> TermiX judges on one question: does hiring an agent on this marketplace
> actually beat doing the job yourself, and can you prove it with numbers?
> See: https://www.bnbchain.org/en/hackathons/smart-money-era

The report must include **at least three real "agent vs no-agent" parallel trials**
with raw outputs, timing, cost, and quality comparisons. At least one trial
must be in a **trading, equities, or security** category.

---

## Trial 1 — [Category: Grid Trading / Yield / Health Factor]

### Task
> Describe the exact task given to both the agent and the manual baseline.

### Agent Setup
- Agent wallet: `0x...`
- Session: allowlist, spend cap, expiry (from onchain registry)
- Chain: BSC mainnet / testnet
- Model: [LLM used]
- Cost per call: $[usd]

### Run Log

| Step | Agent | Manual Baseline |
|------|-------|----------------|
| Time to start | T+0s | T+0s |
| Time to first action | T+Xs | T+Ys |
| LLM calls | N | N/A |
| Gas spent | $[usd] | $[usd] |
| Error rate | X% | Y% |
| Final output | [link / hash] | [link] |

### Raw Output Diff

```
[agent output — paste raw]
---
[manual output — paste raw]
```

### Score

| Metric | Agent | Baseline | Advantage |
|--------|-------|----------|-----------|
| Time | Xm | Ym | +Y-X min |
| Cost | $A | $B | +$B-A saved |
| Accuracy | 95% | 92% | +3pp |
| Availability | 24/7 | 8h/day | +16h |

**Agent Advantage: [quantified — e.g. "saved 23 min, $4.20, 0.5% better accuracy"]**

---

## Trial 2 — [Category: Rebalancing / Trading]

*(same structure as Trial 1)*

---

## Trial 3 — [Category: Security / Trading — REQUIRED]

*(same structure as Trial 1)*

---

## Aggregate Agent Advantage

| Category | Tasks | Avg Time Saved | Avg Cost Saved | Avg Quality Delta |
|----------|-------|----------------|----------------|-------------------|
| Grid Trading | N | X min | $Y | +Zpp |
| Yield Opt. | N | X min | $Y | +Zpp |
| Security | N | X min | $Y | +Zpp |

**Conclusion:**
> [1-2 sentences. E.g.: "Across 3 trials the agent completed tasks at 3.2x
> the speed of a manual operator, at 40% lower cost, with equivalent or
> better accuracy. The agent's ability to monitor 24/7 without fatigue
> is the primary advantage in time-sensitive scenarios."]

---

## Onchain Verification

For each trial, include the onchain transaction hash that proves the agent
acted. TermiX will read the explorer to verify the session scope.

| Trial | Agent Wallet | Tx Hash (BSCScan) |
|-------|-------------|--------------------|
| 1 | `0x...` | `0x...` |
| 2 | `0x...` | `0x...` |
| 3 | `0x...` | `0x...` |

---

*Report generated for the Build the Era hackathon. 2026-08-31.*