# AgentParallax — Build the Era

> AgentParallax is the discovery layer for BNB Chain AI agents.
> Hackathon: 5 Aug – 9 Sep 2026 · Prize: $30,000 USDT + adoption as BNB Agent Studio front door.
> https://www.bnbchain.org/en/hackathons/smart-money-era

## What It Does

One venue to **discover, compare, and hire** autonomous AI agents on BNB Smart Chain.

- **200,000+ agents** registered under ERC-8004 (largest ERC-8004 ecosystem, ~60% of all registered agents across 26 chains)
- **Four first-class categories**, all equally deep:

| Category | What the agent does |
|----------|---------------------|
| Rebalancing | Manages LP ranges, resets positions automatically |
| Grid Trading | Places and manages automated grid orders |
| Yield Optimisation | Routes liquidity to the highest available APR |
| Health Factor Monitoring | Protects lending positions from liquidation |

## Stack

| Layer | Technology | Role |
|-------|-----------|------|
| Identity | ERC-8004 | Onchain agent identity + registry |
| Task/Payment | ERC-8183 + x402 | Escrowed task interface, self-paying LLM |
| Session Keys | Altana / Trust Wallet AgentKit | Scoped permissions, spend caps, onchain revocation |
| Data | 8004scan Pro API | Agent discovery, semantic search, reputation |
| Judge | CAP / deepseek-v4-flash | Rank agents by live signals |
| DeFi | PancakeSwap V3 SDK | Rebalancer, yield routing, health factor |
| Blockchain | BNB Smart Chain (56) | Execution layer |

## Getting Started

```bash
git clone https://github.com/Carlys17/agentparallax.git
cd agentparallax
cp .env.example .env
# Fill in .env — see section below

npm install
npm run build
npm run dev      # API server on :8787
```

## Environment Variables

```env
BSC_RPC_URL=https://bsc-dataseed.bnbchain.org
BSC_TESTNET_RPC_URL=https://data-seed-prebsc-1-s1.bnbchain.org:8545
API_8004SCAN_KEY=           # free tier: 600 req/min, 100k/day
CAP_BASE_URL=https://gw.capminal.ai/api/inference/v1
CAP_API_KEY=
CAP_MODEL=deepseek-v4-flash   # avoid tencent/hy4-preview (429006)
ALTANA_RPC_URL=
```

> **8004scan Pro-tier free for hackathon participants.**
> Apply at: https://forms.gle/jQevEPCAacBXaKG79
> After approval: 500 req/min, 100k/day.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/agents?category=rebalancing&chainId=56` | Browse agents by category |
| GET | `/api/agents/:chainId/:tokenId` | Single agent detail |
| GET | `/api/agents/search/semantic?q=...` | Semantic search |
| GET | `/api/stats/global` | Platform-wide statistics |
| POST | `/api/hire` | Hire an agent (session-key checked) |

## Modules

| Module | File | Notes |
|--------|------|-------|
| Agent types | `src/types/agent.ts` | Core types, categories |
| 8004scan client | `src/clients/eight004scan.ts` | Discovery + semantic search |
| CAP judge | `src/llm/cap-judge.ts` | Rank agents via LLM |
| Session keys | `src/wallet/session.ts` | Scoped allowlist + spend caps |
| x402 refill | `src/payments/x402-refill.ts` | Auto-refill LLM credits |
| PancakeRebalancer | `src/pancake/rebalancer.ts` | V3 range rebalancer |
| GridTrading | `src/pancake/grid-trading.ts` | Grid order manager |
| YieldOptimiser | `src/pancake/yield-optimiser.ts` | Farm ranker |
| HealthFactor | `src/pancake/health-factor.ts` | Lending monitor |
| API server | `src/api/server.ts` | Express REST API |

## Partner Track Integration

### TermiX Challenge ($10,000 USDT)
See `TERMIX_AGENT_ADVANTAGE_REPORT.md` — 3 parallel trials, raw outputs,
timing, cost, quality. At least 1 trial in trading/equities/security.

### Altana Track (50,000 XP)
Agents transact via Altana session keys registered onchain. Testnet tx
required in the Altana explorer. Session scoped: allowlist, spend cap, expiry.

### PancakeSwap Challenge (1,000 CAKE)
Agents must deliver real benefit to PancakeSwap traders or LPs:
rebalance V3 ranges, chase CAKE yield, route via Smart Router, or safe
automated swaps.

## Judging Criteria

| Criterion | Weight | What Great Looks Like |
|-----------|--------|-----------------------|
| Functionality | ~33% | Full journey works: land → find → understand → hire, zero dead ends |
| Data Quality | ~33% | Real-time, accurate, genuinely informative |
| Agent Diversity | ~33% | All 4 categories surfaced with equal depth |

## References

- Hackathon page: https://www.bnbchain.org/en/hackathons/smart-money-era
- Registration form: https://forms.gle/9g9XPNFwnYaHAz9L8
- 8004scan: https://8004scan.io/developers
- BNB Agent Studio: https://www.bnbchain.org/en/bnb-agent-studio
- PancakeSwap agent guide: https://docs.pancakeswap.finance/trading-tools/building-trading-agents-on-pancakeswap-v3
- TermiX docs: https://docs.termix.ai/
- Altana docs: https://www.altana.network/

## Key Dates

| Milestone | Date |
|-----------|------|
| Build period | 5 Aug – 9 Sep 2026 |
| Judging | 9–23 Sep 2026 |
| Winner announcement | 5 Nov 2026 |

## License

MIT