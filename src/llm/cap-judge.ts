// LLM judge via CAP gateway (deepseek-v4-flash).
// Avoid tencent/hy4-preview — frequent 429006 rate-limit errors.
// Key lives in the 9router DB (see memory), base URL gw.capminal.ai.
//
// Used for two jobs in this repo:
//   1. Scoring/ranking agents for a category ("which rebalancer is best now?")
//   2. Reasoning over market signals when rules alone are not enough

export type JudgeRequest = {
  category: string;
  candidates: {
    tokenId: string;
    reputation: { score: number; jobsCompleted: number; successRate: number };
    capabilities: { category: string; description: string; pricingUsd: number }[];
  }[];
  question?: string;
};

export type JudgeVerdict = {
  ranked: { tokenId: string; score: number; reason: string }[];
  model: string;
  spentUsd: number;
};

const DEFAULT_MODEL = process.env.CAP_MODEL ?? "deepseek-v4-flash";
const BASE = process.env.CAP_BASE_URL ?? "https://gw.capminal.ai/api/inference/v1";

export async function judgeAgents(req: JudgeRequest, apiKey?: string): Promise<JudgeVerdict> {
  const prompt = [
    `Category: ${req.category}`,
    req.question ?? "Rank these agents for hire right now.",
    "",
    ...req.candidates.map(
      (c) =>
        `- tokenId=${c.tokenId} rep=${c.reputation.score} jobs=${c.reputation.jobsCompleted} ` +
        `success=${c.reputation.successRate} caps=[${c.capabilities.map((x) => x.category).join(",")}]`,
    ),
  ].join("\n");

  const res = await fetch(`${BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": "Mozilla/5.0", // plain UA — urllib/requests default gets CF 1010
      ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({ model: DEFAULT_MODEL, messages: [{ role: "user", content: prompt }] }),
  });
  if (!res.ok) throw new Error(`CAP judge ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content ?? "";

  // Naive parse: model should output "- tokenId=0x... score=N reason=..." lines
  const ranked = text
    .split("\n")
    .filter((l) => l.trim().startsWith("-"))
    .map((l) => {
      const tokenId = /tokenId=(0x[0-9a-fA-F]+)/.exec(l)?.[1] ?? "";
      const score = Number(/score=(\d+)/.exec(l)?.[1] ?? 0);
      const reason = l.replace(/-.*?(?=\w)/, "").trim();
      return { tokenId, score, reason };
    })
    .filter((r) => r.tokenId);

  return { ranked, model: DEFAULT_MODEL, spentUsd: 0 };
}